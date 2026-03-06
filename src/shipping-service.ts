import type { RateRequest, RateQuote } from "./domain/models";
import { ShippingError, ShippingErrorCode } from "./domain/errors";
import { rateRequestSchema } from "./domain/validation";
import type { CarrierRegistry } from "./carriers/registry";

export class ShippingService {
  constructor(private readonly registry: CarrierRegistry) {}

  /**
   * Get rate quotes for a shipment.
   *
   * @param request  - Carrier-agnostic rate request.
   * @param carrierId - If provided, only query this carrier.
   *                    If omitted, query all registered carriers and
   *                    return aggregated results sorted by price.
   */
  async getRates(
    request: RateRequest,
    carrierId?: string
  ): Promise<RateQuote[]> {
    const validation = rateRequestSchema.safeParse(request);
    if (!validation.success) {
      throw new ShippingError(
        ShippingErrorCode.VALIDATION_ERROR,
        "Invalid rate request",
        undefined,
        undefined,
        { errors: validation.error.flatten().fieldErrors }
      );
    }

    if (carrierId) {
      const carrier = this.registry.get(carrierId);
      return carrier.getRates(request);
    }

    const carriers = this.registry.getAll();
    if (carriers.length === 0) {
      throw new ShippingError(
        ShippingErrorCode.CARRIER_NOT_FOUND,
        "No carriers are registered"
      );
    }

    const results = await Promise.allSettled(
      carriers.map((c) => c.getRates(request))
    );

    const quotes: RateQuote[] = [];
    const errors: ShippingError[] = [];

    for (const result of results) {
      if (result.status === "fulfilled") {
        quotes.push(...result.value);
      } else {
        errors.push(result.reason as ShippingError);
      }
    }

    if (quotes.length === 0 && errors.length > 0) {
      throw errors[0];
    }

    return quotes.sort((a, b) => a.totalPrice - b.totalPrice);
  }
}
