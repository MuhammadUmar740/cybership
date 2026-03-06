import type {
  UpsRateResponseEnvelope,
  UpsOAuthTokenResponse,
  UpsErrorResponseEnvelope,
} from "../../carriers/ups/types";

export const VALID_TOKEN_RESPONSE: UpsOAuthTokenResponse = {
  token_type: "Bearer",
  issued_at: "1706803200000",
  client_id: "test-client-id",
  access_token: "eyJhbGciOiJSUzI1NiJ9.test-token",
  expires_in: "14399",
  status: "approved",
};

export const EXPIRED_TOKEN_RESPONSE: UpsOAuthTokenResponse = {
  ...VALID_TOKEN_RESPONSE,
  expires_in: "0",
};

export const RATE_SHOP_RESPONSE: UpsRateResponseEnvelope = {
  RateResponse: {
    Response: {
      ResponseStatus: { Code: "1", Description: "Success" },
      Alert: [
        {
          Code: "110971",
          Description:
            "Your invoice may vary from the displayed reference rates",
        },
      ],
      TransactionReference: { CustomerContext: "rate-test" },
    },
    RatedShipment: [
      {
        Service: { Code: "03", Description: "" },
        RatedShipmentAlert: [
          {
            Code: "110971",
            Description:
              "Your invoice may vary from the displayed reference rates",
          },
        ],
        BillingWeight: {
          UnitOfMeasurement: { Code: "LBS", Description: "Pounds" },
          Weight: "5.0",
        },
        TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "11.30" },
        ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
        TotalCharges: { CurrencyCode: "USD", MonetaryValue: "11.30" },
        GuaranteedDelivery: { BusinessDaysInTransit: "5" },
        RatedPackage: [
          {
            TransportationCharges: {
              CurrencyCode: "USD",
              MonetaryValue: "11.30",
            },
            ServiceOptionsCharges: {
              CurrencyCode: "USD",
              MonetaryValue: "0.00",
            },
            TotalCharges: { CurrencyCode: "USD", MonetaryValue: "11.30" },
            Weight: "5.0",
            BillingWeight: {
              UnitOfMeasurement: { Code: "LBS", Description: "Pounds" },
              Weight: "5.0",
            },
          },
        ],
      },
      {
        Service: { Code: "02", Description: "" },
        BillingWeight: {
          UnitOfMeasurement: { Code: "LBS", Description: "Pounds" },
          Weight: "5.0",
        },
        TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "22.45" },
        ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
        TotalCharges: { CurrencyCode: "USD", MonetaryValue: "22.45" },
        GuaranteedDelivery: { BusinessDaysInTransit: "2" },
        RatedPackage: [
          {
            TransportationCharges: {
              CurrencyCode: "USD",
              MonetaryValue: "22.45",
            },
            ServiceOptionsCharges: {
              CurrencyCode: "USD",
              MonetaryValue: "0.00",
            },
            TotalCharges: { CurrencyCode: "USD", MonetaryValue: "22.45" },
            Weight: "5.0",
          },
        ],
      },
      {
        Service: { Code: "01", Description: "" },
        BillingWeight: {
          UnitOfMeasurement: { Code: "LBS", Description: "Pounds" },
          Weight: "5.0",
        },
        TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "45.99" },
        ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
        TotalCharges: { CurrencyCode: "USD", MonetaryValue: "45.99" },
        GuaranteedDelivery: {
          BusinessDaysInTransit: "1",
          DeliveryByTime: "10:30 A.M.",
        },
        RatedPackage: [
          {
            TransportationCharges: {
              CurrencyCode: "USD",
              MonetaryValue: "45.99",
            },
            ServiceOptionsCharges: {
              CurrencyCode: "USD",
              MonetaryValue: "0.00",
            },
            TotalCharges: { CurrencyCode: "USD", MonetaryValue: "45.99" },
            Weight: "5.0",
          },
        ],
      },
    ],
  },
};

export const SINGLE_RATE_RESPONSE: UpsRateResponseEnvelope = {
  RateResponse: {
    Response: {
      ResponseStatus: { Code: "1", Description: "Success" },
      TransactionReference: { CustomerContext: "rate-single" },
    },
    RatedShipment: [
      {
        Service: { Code: "03", Description: "" },
        BillingWeight: {
          UnitOfMeasurement: { Code: "LBS", Description: "Pounds" },
          Weight: "5.0",
        },
        TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "11.30" },
        ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
        TotalCharges: { CurrencyCode: "USD", MonetaryValue: "11.30" },
        GuaranteedDelivery: { BusinessDaysInTransit: "5" },
        RatedPackage: [
          {
            TransportationCharges: {
              CurrencyCode: "USD",
              MonetaryValue: "11.30",
            },
            ServiceOptionsCharges: {
              CurrencyCode: "USD",
              MonetaryValue: "0.00",
            },
            TotalCharges: { CurrencyCode: "USD", MonetaryValue: "11.30" },
            Weight: "5.0",
          },
        ],
      },
    ],
  },
};

export const INVALID_ADDRESS_ERROR: UpsErrorResponseEnvelope = {
  response: {
    errors: [
      {
        code: "111210",
        message:
          "The requested service is unavailable between the selected locations.",
      },
    ],
  },
};

export const AUTH_ERROR_RESPONSE: UpsErrorResponseEnvelope = {
  response: {
    errors: [
      {
        code: "250003",
        message: "Invalid Access License number",
      },
    ],
  },
};

export const MULTI_ERROR_RESPONSE: UpsErrorResponseEnvelope = {
  response: {
    errors: [
      { code: "111100", message: "Invalid weight" },
      { code: "111101", message: "Invalid dimensions" },
    ],
  },
};
