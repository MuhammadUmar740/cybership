export interface Address {
  name?: string;
  street1: string;
  street2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
}

export interface PackageDimensions {
  length: number;
  width: number;
  height: number;
}

export interface Package {
  weight: number;
  dimensions: PackageDimensions;
  description?: string;
}

export interface RateRequest {
  origin: Address;
  destination: Address;
  packages: Package[];
  serviceLevel?: string;
}

export interface RateQuote {
  carrier: string;
  carrierServiceCode: string;
  serviceName: string;
  totalPrice: number;
  currency: string;
  estimatedDeliveryDays?: number;
  guaranteedDelivery: boolean;
  billingWeight?: number;
  billingWeightUnit?: string;
}
