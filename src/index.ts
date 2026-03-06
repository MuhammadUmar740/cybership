export type {
  Address,
  Package,
  PackageDimensions,
  RateRequest,
  RateQuote,
} from "./domain/models";
export { ShippingError, ShippingErrorCode } from "./domain/errors";
export {
  rateRequestSchema,
  addressSchema,
  packageSchema,
  packageDimensionsSchema,
} from "./domain/validation";

export { ShippingService } from "./shipping-service";
export type { CarrierAdapter } from "./carriers/types";
export { CarrierRegistry } from "./carriers/registry";

export {
  UpsCarrierAdapter,
  UpsAuthManager,
  UpsApiClient,
  UpsRatingService,
} from "./carriers/ups";
export type { UpsConfig } from "./carriers/ups";
export { upsConfigSchema, loadUpsConfigFromEnv } from "./carriers/ups";

export type {
  HttpClient,
  HttpRequestOptions,
  HttpResponse,
} from "./http/types";
export { FetchHttpClient } from "./http/fetch-client";

export type { ShippingConfig } from "./config";
