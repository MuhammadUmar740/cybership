import type { HttpClient, HttpResponse } from "../../http/types";
import type { UpsAuthManager } from "./auth";
import type { UpsConfig } from "./config";
import type { UpsErrorResponseEnvelope } from "./types";
import { ShippingError, ShippingErrorCode } from "../../domain/errors";

export class UpsApiClient {
  constructor(
    private readonly config: UpsConfig,
    private readonly httpClient: HttpClient,
    private readonly authManager: UpsAuthManager
  ) {}

  async post<TReq, TRes>(
    path: string,
    body: TReq,
    retryOnAuthFailure = true
  ): Promise<TRes> {
    const token = await this.authManager.getAccessToken();
    const url = `${this.config.baseUrl}${path}`;

    let response: HttpResponse;
    try {
      response = await this.httpClient.request({
        url,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          transId: `txn-${Date.now()}`,
          transactionSrc: "cybership",
        },
        body,
        timeout: this.config.timeoutMs,
      });
    } catch (error) {
      if ((error as Error).name === "AbortError") {
        throw new ShippingError(
          ShippingErrorCode.TIMEOUT_ERROR,
          `UPS API request to ${path} timed out after ${this.config.timeoutMs}ms`,
          "ups",
          undefined,
          { url, timeout: this.config.timeoutMs },
          error as Error
        );
      }
      throw new ShippingError(
        ShippingErrorCode.NETWORK_ERROR,
        `UPS API request failed: ${(error as Error).message}`,
        "ups",
        undefined,
        { url },
        error as Error
      );
    }

    if (response.status === 401 && retryOnAuthFailure) {
      this.authManager.clearToken();
      return this.post<TReq, TRes>(path, body, false);
    }

    if (response.status === 429) {
      throw new ShippingError(
        ShippingErrorCode.RATE_LIMIT_ERROR,
        "UPS API rate limit exceeded",
        "ups",
        429,
        { url }
      );
    }

    if (response.status >= 400) {
      const errorBody = response.data as UpsErrorResponseEnvelope | undefined;
      const messages = errorBody?.response?.errors
        ?.map((e) => `[${e.code}] ${e.message}`)
        .join("; ");

      throw new ShippingError(
        ShippingErrorCode.CARRIER_API_ERROR,
        messages || `UPS API returned status ${response.status}`,
        "ups",
        response.status,
        { url, errors: errorBody?.response?.errors }
      );
    }

    return response.data as TRes;
  }
}
