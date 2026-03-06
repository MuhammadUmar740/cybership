import type { RateRequest, RateQuote } from "../../domain/models";
import type { UpsApiClient } from "./client";
import type { UpsConfig } from "./config";
import type { UpsRateResponseEnvelope } from "./types";
import { buildUpsRateRequest, mapUpsRateResponse } from "./mappers";
import { ShippingError, ShippingErrorCode } from "../../domain/errors";

const RATING_API_VERSION = "v2409";

export class UpsRatingService {
  constructor(
    private readonly apiClient: UpsApiClient,
    private readonly config: UpsConfig
  ) {}

  async getRates(request: RateRequest): Promise<RateQuote[]> {
    const requestOption = request.serviceLevel ? "Rate" : "Shop";
    const path = `/api/rating/${RATING_API_VERSION}/${requestOption}`;

    const upsPayload = buildUpsRateRequest(request, this.config.accountNumber);

    const response = await this.apiClient.post<
      typeof upsPayload,
      UpsRateResponseEnvelope
    >(path, upsPayload);

    try {
      return mapUpsRateResponse(response);
    } catch (error) {
      throw new ShippingError(
        ShippingErrorCode.MALFORMED_RESPONSE,
        `Failed to parse UPS rate response: ${(error as Error).message}`,
        "ups",
        undefined,
        undefined,
        error as Error
      );
    }
  }
}
