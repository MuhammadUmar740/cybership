import { ShippingService } from "./shipping-service";
import { CarrierRegistry } from "./carriers/registry";
import { UpsCarrierAdapter } from "./carriers/ups";
import { FetchHttpClient } from "./http/fetch-client";
import type { UpsConfig } from "./carriers/ups/config";
import type { RateRequest } from "./domain/models";

async function main() {
  // 1. Configure the UPS carrier
  const upsConfig: UpsConfig = {
    clientId: process.env.UPS_CLIENT_ID ?? "demo-client-id",
    clientSecret: process.env.UPS_CLIENT_SECRET ?? "demo-client-secret",
    accountNumber: process.env.UPS_ACCOUNT_NUMBER ?? "demo-account",
    baseUrl: process.env.UPS_BASE_URL ?? "https://wwwcie.ups.com",
    timeoutMs: 30_000,
    tokenRefreshBufferMs: 60_000,
  };

  const registry = new CarrierRegistry();
  registry.register(new UpsCarrierAdapter(upsConfig, new FetchHttpClient()));

  const shipping = new ShippingService(registry);

  const request: RateRequest = {
    origin: {
      name: "Cybership HQ",
      street1: "123 Main St",
      city: "Timonium",
      state: "MD",
      postalCode: "21093",
      country: "US",
    },
    destination: {
      name: "Customer",
      street1: "456 Oak Ave",
      city: "Alpharetta",
      state: "GA",
      postalCode: "30005",
      country: "US",
    },
    packages: [
      {
        weight: 5,
        dimensions: { length: 10, width: 7, height: 5 },
      },
    ],
  };

  try {
    console.log("Fetching shipping rates...");
    const quotes = await shipping.getRates(request);
    console.log("Rate quotes received:");
    for (const q of quotes) {
      console.log(
        `  ${q.serviceName}: $${q.totalPrice.toFixed(2)} ${q.currency}` +
          (q.estimatedDeliveryDays ? ` (${q.estimatedDeliveryDays} days)` : "")
      );
    }
  } catch (error) {
    console.error("Rate request failed:", error);
  }
}

main();
