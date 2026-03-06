export enum ShippingErrorCode {
  VALIDATION_ERROR = "VALIDATION_ERROR",
  AUTHENTICATION_ERROR = "AUTHENTICATION_ERROR",
  RATE_LIMIT_ERROR = "RATE_LIMIT_ERROR",
  CARRIER_API_ERROR = "CARRIER_API_ERROR",
  NETWORK_ERROR = "NETWORK_ERROR",
  TIMEOUT_ERROR = "TIMEOUT_ERROR",
  MALFORMED_RESPONSE = "MALFORMED_RESPONSE",
  CARRIER_NOT_FOUND = "CARRIER_NOT_FOUND",
  CONFIGURATION_ERROR = "CONFIGURATION_ERROR",
}

export class ShippingError extends Error {
  public readonly name = "ShippingError";

  constructor(
    public readonly code: ShippingErrorCode,
    message: string,
    public readonly carrier?: string,
    public readonly statusCode?: number,
    public readonly details?: Record<string, unknown>,
    public readonly cause?: Error
  ) {
    super(message);
    Object.setPrototypeOf(this, ShippingError.prototype);
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      carrier: this.carrier,
      statusCode: this.statusCode,
      details: this.details,
    };
  }
}
