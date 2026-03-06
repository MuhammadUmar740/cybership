export interface UpsRateRequestEnvelope {
  RateRequest: {
    Request: {
      SubVersion?: string;
      TransactionReference?: { CustomerContext?: string };
    };
    Shipment: UpsShipment;
  };
}

export interface UpsShipment {
  Shipper: UpsParty & { ShipperNumber: string };
  ShipTo: UpsParty;
  ShipFrom: UpsParty;
  Service?: UpsServiceCode;
  Package: UpsPackage[];
  ShipmentRatingOptions?: { NegotiatedRatesIndicator?: string };
}

export interface UpsParty {
  Name?: string;
  Address: UpsAddress;
}

export interface UpsAddress {
  AddressLine?: string[];
  City: string;
  StateProvinceCode?: string;
  PostalCode: string;
  CountryCode: string;
}

export interface UpsServiceCode {
  Code: string;
  Description?: string;
}

export interface UpsPackage {
  PackagingType: { Code: string; Description?: string };
  Dimensions: {
    UnitOfMeasurement: { Code: string; Description?: string };
    Length: string;
    Width: string;
    Height: string;
  };
  PackageWeight: {
    UnitOfMeasurement: { Code: string; Description?: string };
    Weight: string;
  };
}

export interface UpsRateResponseEnvelope {
  RateResponse: {
    Response: {
      ResponseStatus: { Code: string; Description: string };
      Alert?: UpsAlert[];
      TransactionReference?: { CustomerContext?: string };
    };
    RatedShipment: UpsRatedShipment[];
  };
}

export interface UpsAlert {
  Code: string;
  Description: string;
}

export interface UpsRatedShipment {
  Service: UpsServiceCode;
  RatedShipmentAlert?: UpsAlert[];
  BillingWeight: {
    UnitOfMeasurement: { Code: string; Description?: string };
    Weight: string;
  };
  TransportationCharges: UpsCharges;
  ServiceOptionsCharges: UpsCharges;
  TotalCharges: UpsCharges;
  NegotiatedRateCharges?: {
    TotalCharge: UpsCharges;
  };
  GuaranteedDelivery?: {
    BusinessDaysInTransit?: string;
    DeliveryByTime?: string;
  };
  RatedPackage: UpsRatedPackage[];
  TimeInTransit?: {
    ServiceSummary?: {
      EstimatedArrival?: {
        BusinessDaysInTransit?: string;
      };
    };
  };
}

export interface UpsCharges {
  CurrencyCode: string;
  MonetaryValue: string;
}

export interface UpsRatedPackage {
  TransportationCharges: UpsCharges;
  ServiceOptionsCharges: UpsCharges;
  TotalCharges: UpsCharges;
  Weight?: string;
  BillingWeight?: {
    UnitOfMeasurement: { Code: string; Description?: string };
    Weight: string;
  };
}

export interface UpsOAuthTokenResponse {
  token_type: string;
  issued_at: string;
  client_id: string;
  access_token: string;
  expires_in: string;
  status: string;
}

export interface UpsErrorResponseEnvelope {
  response: {
    errors: UpsApiError[];
  };
}

export interface UpsApiError {
  code: string;
  message: string;
}
