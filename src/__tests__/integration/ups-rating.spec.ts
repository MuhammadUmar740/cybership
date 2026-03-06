import { MockHttpClient } from "../helpers/mock-http-client";
import { ShippingService } from "../../shipping-service";
import { CarrierRegistry } from "../../carriers/registry";
import { UpsCarrierAdapter } from "../../carriers/ups";
import type { UpsConfig } from "../../carriers/ups/config";
import type { UpsRateRequestEnvelope } from "../../carriers/ups/types";
import {
  VALID_TOKEN_RESPONSE,
  RATE_SHOP_RESPONSE,
  SINGLE_RATE_RESPONSE,
} from "../fixtures/ups-responses";
import {
  DOMESTIC_RATE_REQUEST,
  MULTI_PACKAGE_REQUEST,
  GROUND_ONLY_REQUEST,
} from "../fixtures/sample-requests";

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

describe("UPS Rating — integration", () => {
  describe("rate shopping (no service level)", () => {
    it("returns normalized quotes for all available services", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: RATE_SHOP_RESPONSE });

      const quotes = await service.getRates(DOMESTIC_RATE_REQUEST);

      expect(quotes).toHaveLength(3);
      expect(quotes.map((q) => q.carrierServiceCode)).toEqual(
        expect.arrayContaining(["03", "02", "01"])
      );
    });

    it("sorts quotes by price ascending", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: RATE_SHOP_RESPONSE });

      const quotes = await service.getRates(DOMESTIC_RATE_REQUEST);

      const prices = quotes.map((q) => q.totalPrice);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    });

    it('uses the "Shop" request option in the URL', async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: RATE_SHOP_RESPONSE });

      await service.getRates(DOMESTIC_RATE_REQUEST);

      const req = http.lastRequestTo("/api/rating/");
      expect(req?.url).toContain("/Shop");
    });

    it("normalizes each quote with correct carrier-agnostic fields", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: RATE_SHOP_RESPONSE });

      const quotes = await service.getRates(DOMESTIC_RATE_REQUEST);
      const ground = quotes.find((q) => q.carrierServiceCode === "03")!;

      expect(ground).toMatchObject({
        carrier: "ups",
        carrierServiceCode: "03",
        serviceName: "UPS Ground",
        totalPrice: 11.3,
        currency: "USD",
        estimatedDeliveryDays: 5,
        guaranteedDelivery: true,
        billingWeight: 5.0,
        billingWeightUnit: "LBS",
      });
    });
  });

  describe("single-service rate (service level provided)", () => {
    it('uses the "Rate" request option in the URL', async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: SINGLE_RATE_RESPONSE });

      await service.getRates(GROUND_ONLY_REQUEST);

      const req = http.lastRequestTo("/api/rating/");
      expect(req?.url).toContain("/Rate");
      expect(req?.url).not.toContain("/Shop");
    });

    it("includes the correct UPS service code in the request body", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: SINGLE_RATE_RESPONSE });

      await service.getRates(GROUND_ONLY_REQUEST);

      const req = http.lastRequestTo("/api/rating/");
      const body = req?.body as UpsRateRequestEnvelope;
      expect(body.RateRequest.Shipment.Service).toEqual({
        Code: "03",
        Description: "UPS Ground",
      });
    });

    it("returns a single rate quote", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: SINGLE_RATE_RESPONSE });

      const quotes = await service.getRates(GROUND_ONLY_REQUEST);

      expect(quotes).toHaveLength(1);
      expect(quotes[0].carrierServiceCode).toBe("03");
    });
  });

  describe("request payload construction", () => {
    it("maps origin address to UPS Shipper and ShipFrom", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: RATE_SHOP_RESPONSE });

      await service.getRates(DOMESTIC_RATE_REQUEST);

      const req = http.lastRequestTo("/api/rating/");
      const body = req?.body as UpsRateRequestEnvelope;
      const shipper = body.RateRequest.Shipment.Shipper;

      expect(shipper.Name).toBe("Test Shipper");
      expect(shipper.ShipperNumber).toBe("ABC123");
      expect(shipper.Address).toMatchObject({
        AddressLine: ["123 Main St"],
        City: "Timonium",
        StateProvinceCode: "MD",
        PostalCode: "21093",
        CountryCode: "US",
      });
    });

    it("maps destination address to UPS ShipTo", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: RATE_SHOP_RESPONSE });

      await service.getRates(DOMESTIC_RATE_REQUEST);

      const req = http.lastRequestTo("/api/rating/");
      const body = req?.body as UpsRateRequestEnvelope;
      const shipTo = body.RateRequest.Shipment.ShipTo;

      expect(shipTo.Name).toBe("Test Recipient");
      expect(shipTo.Address.PostalCode).toBe("30005");
    });

    it("maps package dimensions and weight correctly", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: RATE_SHOP_RESPONSE });

      await service.getRates(DOMESTIC_RATE_REQUEST);

      const req = http.lastRequestTo("/api/rating/");
      const body = req?.body as UpsRateRequestEnvelope;
      const pkg = body.RateRequest.Shipment.Package[0];

      expect(pkg.Dimensions).toMatchObject({
        UnitOfMeasurement: { Code: "IN" },
        Length: "10",
        Width: "7",
        Height: "5",
      });
      expect(pkg.PackageWeight).toMatchObject({
        UnitOfMeasurement: { Code: "LBS" },
        Weight: "5",
      });
    });

    it("handles multi-package shipments", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: RATE_SHOP_RESPONSE });

      await service.getRates(MULTI_PACKAGE_REQUEST);

      const req = http.lastRequestTo("/api/rating/");
      const body = req?.body as UpsRateRequestEnvelope;

      expect(body.RateRequest.Shipment.Package).toHaveLength(2);
      expect(body.RateRequest.Shipment.Package[0].PackageWeight.Weight).toBe(
        "3"
      );
      expect(body.RateRequest.Shipment.Package[1].PackageWeight.Weight).toBe(
        "2"
      );
    });

    it("includes authorization header with bearer token", async () => {
      const { http, service } = createStack();
      stubAuth(http);
      http.onPost("/api/rating/", { status: 200, data: RATE_SHOP_RESPONSE });

      await service.getRates(DOMESTIC_RATE_REQUEST);

      const req = http.lastRequestTo("/api/rating/");
      expect(req?.headers?.Authorization).toBe(
        `Bearer ${VALID_TOKEN_RESPONSE.access_token}`
      );
    });
  });

  describe("input validation", () => {
    it("rejects requests with no packages", async () => {
      const { service } = createStack();

      await expect(
        service.getRates({ ...DOMESTIC_RATE_REQUEST, packages: [] })
      ).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
        message: "Invalid rate request",
      });
    });

    it("rejects requests with invalid country code", async () => {
      const { service } = createStack();

      await expect(
        service.getRates({
          ...DOMESTIC_RATE_REQUEST,
          origin: { ...DOMESTIC_RATE_REQUEST.origin, country: "USA" },
        })
      ).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      });
    });

    it("rejects requests with non-positive weight", async () => {
      const { service } = createStack();

      await expect(
        service.getRates({
          ...DOMESTIC_RATE_REQUEST,
          packages: [
            { weight: 0, dimensions: { length: 5, width: 5, height: 5 } },
          ],
        })
      ).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      });
    });

    it("rejects requests with missing city", async () => {
      const { service } = createStack();

      await expect(
        service.getRates({
          ...DOMESTIC_RATE_REQUEST,
          origin: { ...DOMESTIC_RATE_REQUEST.origin, city: "" },
        })
      ).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      });
    });
  });
});
