import type { RateRequest, RateQuote } from "../domain/models";

export interface CarrierAdapter {
  readonly carrierId: string;
  readonly carrierName: string;

  getRates(request: RateRequest): Promise<RateQuote[]>;
}
