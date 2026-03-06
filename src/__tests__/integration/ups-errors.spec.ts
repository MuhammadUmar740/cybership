import { MockHttpClient } from "../helpers/mock-http-client";
import { ShippingService } from "../../shipping-service";
import { CarrierRegistry } from "../../carriers/registry";
import { UpsCarrierAdapter } from "../../carriers/ups";
import type { UpsConfig } from "../../carriers/ups/config";
import { ShippingError, ShippingErrorCode } from "../../domain/errors";
import {
  VALID_TOKEN_RESPONSE,
  INVALID_ADDRESS_ERROR,
  MULTI_ERROR_RESPONSE,
} from "../fixtures/ups-responses";
import { DOMESTIC_RATE_REQUEST } from "../fixtures/sample-requests";

const TEST_CONFIG: UpsConfig = {
  clientId: "test-client-id",
  clientSecret: "test-client-secret",
  accountNumber: "ABC123",
  baseUrl: "https://onlinetools.ups.com",
  timeoutMs: 5000,
  tokenRefreshBufferMs: 0,
};

function createStack() {
  const http = new MockHttpClient();
  const registry = new CarrierRegistry();
  registry.register(new UpsCarrierAdapter(TEST_CONFIG, http));
  const service = new ShippingService(registry);
  return { http, service };
}

function stubAuth(http: MockHttpClient) {
  http.onPost("/security/v1/oauth/token", {
    status: 200,
    data: VALID_TOKEN_RESPONSE,
  });
}

describe("UPS Error Handling — integration", () => {
  describe("4xx carrier API errors", () => {
    it("throws CARRIER_API_ERROR with message from UPS error payload", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 400, data: INVALID_ADDRESS_ERROR });

      await expect(
        service.getRates(DOMESTIC_RATE_REQUEST)
      ).rejects.toMatchObject({
        code: ShippingErrorCode.CARRIER_API_ERROR,
        carrier: "ups",
        statusCode: 400,
        message: expect.stringContaining("111210"),
      });
    });

    it("concatenates multiple error messages", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 400, data: MULTI_ERROR_RESPONSE });

      try {
        await service.getRates(DOMESTIC_RATE_REQUEST);
        fail("Expected an error");
      } catch (error) {
        expect(error).toBeInstanceOf(ShippingError);
        const se = error as ShippingError;
        expect(se.message).toContain("111100");
        expect(se.message).toContain("111101");
      }
    });

    it("includes error details for programmatic access", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 400, data: INVALID_ADDRESS_ERROR });

      try {
        await service.getRates(DOMESTIC_RATE_REQUEST);
        fail("Expected an error");
      } catch (error) {
        const se = error as ShippingError;
        expect(se.details?.errors).toEqual(
          INVALID_ADDRESS_ERROR.response.errors
        );
      }
    });
  });

  describe("5xx server errors", () => {
    it("throws CARRIER_API_ERROR with status code", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", {
        status: 500,
        data: {
          response: {
            errors: [{ code: "INTERNAL", message: "Internal Server Error" }],
          },
        },
      });

      await expect(
        service.getRates(DOMESTIC_RATE_REQUEST)
      ).rejects.toMatchObject({
        code: ShippingErrorCode.CARRIER_API_ERROR,
        statusCode: 500,
        carrier: "ups",
      });
    });

    it("handles 503 Service Unavailable", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", {
        status: 503,
        data: {
          response: {
            errors: [
              { code: "SERVICE_UNAVAILABLE", message: "Try again later" },
            ],
          },
        },
      });

      await expect(
        service.getRates(DOMESTIC_RATE_REQUEST)
      ).rejects.toMatchObject({
        code: ShippingErrorCode.CARRIER_API_ERROR,
        statusCode: 503,
      });
    });
  });

  describe("rate limiting", () => {
    it("throws RATE_LIMIT_ERROR on HTTP 429", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 429, data: {} });

      await expect(
        service.getRates(DOMESTIC_RATE_REQUEST)
      ).rejects.toMatchObject({
        code: ShippingErrorCode.RATE_LIMIT_ERROR,
        carrier: "ups",
        statusCode: 429,
      });
    });
  });

  describe("network errors", () => {
    it("throws NETWORK_ERROR when the request fails to send", async () => {
      const { http, service } = createStack();
      stubAuth(http);

      http.addRoute({
        match: (o) => o.url.includes("/api/rating/"),
        respond: () => {
          throw new Error("ECONNREFUSED");
        },
      });

      await expect(
        service.getRates(DOMESTIC_RATE_REQUEST)
      ).rejects.toMatchObject({
        code: ShippingErrorCode.NETWORK_ERROR,
        carrier: "ups",
        message: expect.stringContaining("ECONNREFUSED"),
      });
    });
  });

  describe("timeout errors", () => {
    it("throws TIMEOUT_ERROR when the request is aborted", async () => {
      const { http, service } = createStack();
      stubAuth(http);

      http.addRoute({
        match: (o) => o.url.includes("/api/rating/"),
        respond: () => {
          const err = new Error("The operation was aborted");
          err.name = "AbortError";
          throw err;
        },
      });

      await expect(
        service.getRates(DOMESTIC_RATE_REQUEST)
      ).rejects.toMatchObject({
        code: ShippingErrorCode.TIMEOUT_ERROR,
        carrier: "ups",
        message: expect.stringContaining("timed out"),
      });
    });
  });

  describe("malformed responses", () => {
    it("throws MALFORMED_RESPONSE when response structure is unexpected", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", {
        status: 200,
        data: { RateResponse: { Response: { ResponseStatus: { Code: "1" } } } },
      });

      await expect(
        service.getRates(DOMESTIC_RATE_REQUEST)
      ).rejects.toMatchObject({
        code: ShippingErrorCode.MALFORMED_RESPONSE,
        carrier: "ups",
      });
    });
  });

  describe("carrier not found", () => {
    it("throws CARRIER_NOT_FOUND for an unregistered carrier", async () => {
      const registry = new CarrierRegistry();
      const service = new ShippingService(registry);

      await expect(
        service.getRates(DOMESTIC_RATE_REQUEST, "fedex")
      ).rejects.toMatchObject({
        code: ShippingErrorCode.CARRIER_NOT_FOUND,
        message: expect.stringContaining("fedex"),
      });
    });

    it("throws CARRIER_NOT_FOUND when no carriers are registered", async () => {
      const registry = new CarrierRegistry();
      const service = new ShippingService(registry);

      await expect(
        service.getRates(DOMESTIC_RATE_REQUEST)
      ).rejects.toMatchObject({
        code: ShippingErrorCode.CARRIER_NOT_FOUND,
      });
    });
  });

  describe("error serialization", () => {
    it("ShippingError serializes to JSON with all fields", async () => {
      const err = new ShippingError(
        ShippingErrorCode.CARRIER_API_ERROR,
        "test error",
        "ups",
        400,
        { key: "value" }
      );

      const json = err.toJSON();
      expect(json).toEqual({
        name: "ShippingError",
        code: "CARRIER_API_ERROR",
        message: "test error",
        carrier: "ups",
        statusCode: 400,
        details: { key: "value" },
      });
    });
  });
});
