import type { HttpClient } from "../../http/types";
import type { UpsConfig } from "./config";
import type { UpsOAuthTokenResponse } from "./types";
import { ShippingError, ShippingErrorCode } from "../../domain/errors";

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

export class UpsAuthManager {
  private cachedToken: CachedToken | null = null;

  constructor(
    private readonly config: UpsConfig,
    private readonly httpClient: HttpClient,
    private readonly clock: () => number = Date.now
  ) {}

  async getAccessToken(): Promise<string> {
    if (this.cachedToken && !this.isExpired()) {
      return this.cachedToken.accessToken;
    }
    return this.acquireToken();
  }

  clearToken(): void {
    this.cachedToken = null;
  }

  private isExpired(): boolean {
    if (!this.cachedToken) return true;
    return (
      this.clock() >=
      this.cachedToken.expiresAt - this.config.tokenRefreshBufferMs
    );
  }

  private async acquireToken(): Promise<string> {
    const credentials = Buffer.from(
      `${this.config.clientId}:${this.config.clientSecret}`
    ).toString("base64");

    try {
      const response = await this.httpClient.request<UpsOAuthTokenResponse>({
        url: `${this.config.baseUrl}/security/v1/oauth/token`,
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${credentials}`,
        },
        body: "grant_type=client_credentials",
        timeout: this.config.timeoutMs,
      });

      if (response.status !== 200) {
        throw new ShippingError(
          ShippingErrorCode.AUTHENTICATION_ERROR,
          `UPS OAuth token request failed with status ${response.status}`,
          "ups",
          response.status,
          { response: response.data as unknown as Record<string, unknown> }
        );
      }

      const { access_token, expires_in } = response.data;
      if (!access_token) {
        throw new ShippingError(
          ShippingErrorCode.AUTHENTICATION_ERROR,
          "UPS OAuth response missing access_token",
          "ups",
          response.status
        );
      }

      const expiresInMs = parseInt(expires_in, 10) * 1000;
      this.cachedToken = {
        accessToken: access_token,
        expiresAt: this.clock() + expiresInMs,
      };

      return access_token;
    } catch (error) {
      if (error instanceof ShippingError) throw error;

      throw new ShippingError(
        ShippingErrorCode.AUTHENTICATION_ERROR,
        `Failed to acquire UPS OAuth token: ${(error as Error).message}`,
        "ups",
        undefined,
        undefined,
        error as Error
      );
    }
  }
}
