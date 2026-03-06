import { MockHttpClient } from "../helpers/mock-http-client";
import { UpsAuthManager } from "../../carriers/ups/auth";
import { UpsCarrierAdapter } from "../../carriers/ups";
import { CarrierRegistry } from "../../carriers/registry";
import { ShippingService } from "../../shipping-service";
import type { UpsConfig } from "../../carriers/ups/config";
import {
  VALID_TOKEN_RESPONSE,
  RATE_SHOP_RESPONSE,
} from "../fixtures/ups-responses";
import { DOMESTIC_RATE_REQUEST } from "../fixtures/sample-requests";
import { ShippingError, ShippingErrorCode } from "../../domain/errors";

const TEST_CONFIG: UpsConfig = {
  clientId: "test-client-id",
  clientSecret: "test-client-secret",
  accountNumber: "ABC123",
  baseUrl: "https://onlinetools.ups.com",
  timeoutMs: 5000,
  tokenRefreshBufferMs: 60_000,
};

describe("UPS OAuth Auth Lifecycle — integration", () => {
  describe("token acquisition", () => {
    it("acquires a token using client credentials", async () => {
      const http = new MockHttpClient();
      http.onPost("/security/v1/oauth/token", {
        status: 200,
        data: VALID_TOKEN_RESPONSE,
      });

      const auth = new UpsAuthManager(TEST_CONFIG, http);
      const token = await auth.getAccessToken();

      expect(token).toBe(VALID_TOKEN_RESPONSE.access_token);
    });

    it("sends Basic auth header with base64-encoded credentials", async () => {
      const http = new MockHttpClient();
      http.onPost("/security/v1/oauth/token", {
        status: 200,
        data: VALID_TOKEN_RESPONSE,
      });

      const auth = new UpsAuthManager(TEST_CONFIG, http);
      await auth.getAccessToken();

      const req = http.lastRequestTo("/oauth/token");
      const expected = Buffer.from(
        "test-client-id:test-client-secret"
      ).toString("base64");
      expect(req?.headers?.Authorization).toBe(`Basic ${expected}`);
    });

    it("sends grant_type=client_credentials as form body", async () => {
      const http = new MockHttpClient();
      http.onPost("/security/v1/oauth/token", {
        status: 200,
        data: VALID_TOKEN_RESPONSE,
      });

      const auth = new UpsAuthManager(TEST_CONFIG, http);
      await auth.getAccessToken();

      const req = http.lastRequestTo("/oauth/token");
      expect(req?.body).toBe("grant_type=client_credentials");
      expect(req?.headers?.["Content-Type"]).toBe(
        "application/x-www-form-urlencoded"
      );
    });
  });

  describe("token caching", () => {
    it("reuses a cached token on subsequent calls", async () => {
      const http = new MockHttpClient();
      http.onPost("/security/v1/oauth/token", {
        status: 200,
        data: VALID_TOKEN_RESPONSE,
      });

      const auth = new UpsAuthManager(TEST_CONFIG, http);
      const t1 = await auth.getAccessToken();
      const t2 = await auth.getAccessToken();

      expect(t1).toBe(t2);
      const tokenRequests = http.requests.filter((r) =>
        r.url.includes("/oauth/token")
      );
      expect(tokenRequests).toHaveLength(1);
    });

    it("does not re-acquire when token is still valid", async () => {
      const http = new MockHttpClient();
      http.onPost("/security/v1/oauth/token", {
        status: 200,
        data: VALID_TOKEN_RESPONSE,
      });
      http.onPost("/api/rating/", { status: 200, data: RATE_SHOP_RESPONSE });

      const registry = new CarrierRegistry();
      registry.register(new UpsCarrierAdapter(TEST_CONFIG, http));
      const service = new ShippingService(registry);

      await service.getRates(DOMESTIC_RATE_REQUEST);
      await service.getRates(DOMESTIC_RATE_REQUEST);

      const tokenRequests = http.requests.filter((r) =>
        r.url.includes("/oauth/token")
      );
      expect(tokenRequests).toHaveLength(1);
    });
  });

  describe("token refresh on expiry", () => {
    it("acquires a new token when the cached one is about to expire", async () => {
      const http = new MockHttpClient();
      http.onPost("/security/v1/oauth/token", {
        status: 200,
        data: VALID_TOKEN_RESPONSE,
      });

      let now = 1_000_000;
      const clock = () => now;
      const auth = new UpsAuthManager(TEST_CONFIG, http, clock);

      await auth.getAccessToken();

      now += 14_399_000;
      await auth.getAccessToken();

      const tokenRequests = http.requests.filter((r) =>
        r.url.includes("/oauth/token")
      );
      expect(tokenRequests).toHaveLength(2);
    });

    it("does NOT refresh when within the validity window", async () => {
      const http = new MockHttpClient();
      http.onPost("/security/v1/oauth/token", {
        status: 200,
        data: VALID_TOKEN_RESPONSE,
      });

      let now = 1_000_000;
      const clock = () => now;
      const auth = new UpsAuthManager(TEST_CONFIG, http, clock);

      await auth.getAccessToken();

      now += 60_000;
      await auth.getAccessToken();

      const tokenRequests = http.requests.filter((r) =>
        r.url.includes("/oauth/token")
      );
      expect(tokenRequests).toHaveLength(1);
    });
  });

  describe("transparent 401 retry", () => {
    it("clears token and retries on 401 from the rating API", async () => {
      const http = new MockHttpClient();
      let tokenCallCount = 0;

      http.addRoute({
        match: (o) => o.method === "POST" && o.url.includes("/oauth/token"),
        respond: () => {
          tokenCallCount++;
          return { status: 200, headers: {}, data: VALID_TOKEN_RESPONSE };
        },
      });

      let ratingCallCount = 0;
      http.addRoute({
        match: (o) => o.method === "POST" && o.url.includes("/api/rating/"),
        respond: () => {
          ratingCallCount++;
          if (ratingCallCount === 1) {
            return { status: 401, headers: {}, data: {} };
          }
          return { status: 200, headers: {}, data: RATE_SHOP_RESPONSE };
        },
      });

      const registry = new CarrierRegistry();
      registry.register(new UpsCarrierAdapter(TEST_CONFIG, http));
      const service = new ShippingService(registry);

      const quotes = await service.getRates(DOMESTIC_RATE_REQUEST);

      expect(quotes.length).toBeGreaterThan(0);
      expect(tokenCallCount).toBe(2);
      expect(ratingCallCount).toBe(2);
    });
  });

  describe("authentication failure", () => {
    it("throws AUTHENTICATION_ERROR when OAuth returns 401", async () => {
      const http = new MockHttpClient();
      http.onPost("/security/v1/oauth/token", {
        status: 401,
        data: { error: "invalid_client" },
      });

      const auth = new UpsAuthManager(TEST_CONFIG, http);

      await expect(auth.getAccessToken()).rejects.toThrow(ShippingError);
      await expect(auth.getAccessToken()).rejects.toMatchObject({
        code: ShippingErrorCode.AUTHENTICATION_ERROR,
        carrier: "ups",
        statusCode: 401,
      });
    });

    it("throws AUTHENTICATION_ERROR when response is missing access_token", async () => {
      const http = new MockHttpClient();
      http.onPost("/security/v1/oauth/token", {
        status: 200,
        data: { ...VALID_TOKEN_RESPONSE, access_token: "" },
      });

      const auth = new UpsAuthManager(TEST_CONFIG, http);

      await expect(auth.getAccessToken()).rejects.toMatchObject({
        code: ShippingErrorCode.AUTHENTICATION_ERROR,
        message: expect.stringContaining("missing access_token"),
      });
    });
  });
});
