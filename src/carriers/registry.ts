import type { CarrierAdapter } from "./types";
import { ShippingError, ShippingErrorCode } from "../domain/errors";

export class CarrierRegistry {
  private readonly carriers = new Map<string, CarrierAdapter>();

  register(adapter: CarrierAdapter): void {
    this.carriers.set(adapter.carrierId, adapter);
  }

  get(carrierId: string): CarrierAdapter {
    const carrier = this.carriers.get(carrierId);
    if (!carrier) {
      throw new ShippingError(
        ShippingErrorCode.CARRIER_NOT_FOUND,
        `Carrier '${carrierId}' is not registered`
      );
    }
    return carrier;
  }

  getAll(): CarrierAdapter[] {
    return Array.from(this.carriers.values());
  }

  has(carrierId: string): boolean {
    return this.carriers.has(carrierId);
  }
}
