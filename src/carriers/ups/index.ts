import type { CarrierAdapter } from "../types";
import type { RateRequest, RateQuote } from "../../domain/models";
import type { UpsConfig } from "./config";
import type { HttpClient } from "../../http/types";
import { UpsAuthManager } from "./auth";
import { UpsApiClient } from "./client";
import { UpsRatingService } from "./rating";

export class UpsCarrierAdapter implements CarrierAdapter {
  readonly carrierId = "ups";
  readonly carrierName = "United Parcel Service";

  private readonly ratingService: UpsRatingService;

  constructor(config: UpsConfig, httpClient: HttpClient) {
    const authManager = new UpsAuthManager(config, httpClient);
    const apiClient = new UpsApiClient(config, httpClient, authManager);
    this.ratingService = new UpsRatingService(apiClient, config);
  }

  async getRates(request: RateRequest): Promise<RateQuote[]> {
    return this.ratingService.getRates(request);
  }
}

export { UpsAuthManager } from "./auth";
export { UpsApiClient } from "./client";
export { UpsRatingService } from "./rating";
export { UpsConfig, upsConfigSchema, loadUpsConfigFromEnv } from "./config";
