import type {
  Address,
  Package,
  RateRequest,
  RateQuote,
} from "../../domain/models";
import type {
  UpsRateRequestEnvelope,
  UpsAddress,
  UpsPackage,
  UpsRateResponseEnvelope,
  UpsRatedShipment,
} from "./types";

export const UPS_SERVICE_NAMES: Record<string, string> = {
  "01": "UPS Next Day Air",
  "02": "UPS 2nd Day Air",
  "03": "UPS Ground",
  "07": "UPS Worldwide Express",
  "08": "UPS Worldwide Expedited",
  "11": "UPS Standard",
  "12": "UPS 3 Day Select",
  "13": "UPS Next Day Air Saver",
  "14": "UPS Next Day Air Early",
  "59": "UPS 2nd Day Air A.M.",
  "65": "UPS Saver",
  "72": "UPS Worldwide Economy DDP",
  "96": "UPS Worldwide Express Freight",
};

const SERVICE_LEVEL_TO_CODE: Record<string, string> = {
  ground: "03",
  next_day_air: "01",
  "2nd_day_air": "02",
  "3_day_select": "12",
  next_day_air_saver: "13",
  next_day_air_early: "14",
  "2nd_day_air_am": "59",
  worldwide_express: "07",
  worldwide_expedited: "08",
  standard: "11",
  saver: "65",
};

export function mapAddressToUps(address: Address): UpsAddress {
  const lines = [address.street1];
  if (address.street2) lines.push(address.street2);

  return {
    AddressLine: lines,
    City: address.city,
    StateProvinceCode: address.state,
    PostalCode: address.postalCode,
    CountryCode: address.country,
  };
}

export function mapPackageToUps(pkg: Package): UpsPackage {
  return {
    PackagingType: { Code: "02", Description: "Package" },
    Dimensions: {
      UnitOfMeasurement: { Code: "IN", Description: "Inches" },
      Length: String(pkg.dimensions.length),
      Width: String(pkg.dimensions.width),
      Height: String(pkg.dimensions.height),
    },
    PackageWeight: {
      UnitOfMeasurement: { Code: "LBS", Description: "Pounds" },
      Weight: String(pkg.weight),
    },
  };
}

export function resolveServiceCode(serviceLevel?: string): string | undefined {
  if (!serviceLevel) return undefined;
  const normalized = serviceLevel.toLowerCase().trim();
  return SERVICE_LEVEL_TO_CODE[normalized] ?? serviceLevel;
}

export function buildUpsRateRequest(
  request: RateRequest,
  accountNumber: string
): UpsRateRequestEnvelope {
  const serviceCode = resolveServiceCode(request.serviceLevel);

  return {
    RateRequest: {
      Request: {
        SubVersion: "2409",
        TransactionReference: { CustomerContext: `rate-${Date.now()}` },
      },
      Shipment: {
        Shipper: {
          Name: request.origin.name ?? "Shipper",
          ShipperNumber: accountNumber,
          Address: mapAddressToUps(request.origin),
        },
        ShipTo: {
          Name: request.destination.name ?? "Recipient",
          Address: mapAddressToUps(request.destination),
        },
        ShipFrom: {
          Name: request.origin.name ?? "Shipper",
          Address: mapAddressToUps(request.origin),
        },
        ...(serviceCode
          ? {
              Service: {
                Code: serviceCode,
                Description: UPS_SERVICE_NAMES[serviceCode] ?? "",
              },
            }
          : {}),
        Package: request.packages.map(mapPackageToUps),
      },
    },
  };
}

export function mapUpsRateResponse(
  response: UpsRateResponseEnvelope
): RateQuote[] {
  const shipments = Array.isArray(response.RateResponse.RatedShipment)
    ? response.RateResponse.RatedShipment
    : [response.RateResponse.RatedShipment];

  return shipments.map(mapRatedShipment);
}

function mapRatedShipment(s: UpsRatedShipment): RateQuote {
  const code = s.Service.Code;

  return {
    carrier: "ups",
    carrierServiceCode: code,
    serviceName: UPS_SERVICE_NAMES[code] ?? `UPS Service ${code}`,
    totalPrice: parseFloat(s.TotalCharges.MonetaryValue),
    currency: s.TotalCharges.CurrencyCode,
    estimatedDeliveryDays: s.GuaranteedDelivery?.BusinessDaysInTransit
      ? parseInt(s.GuaranteedDelivery.BusinessDaysInTransit, 10)
      : undefined,
    guaranteedDelivery: !!s.GuaranteedDelivery,
    billingWeight: parseFloat(s.BillingWeight.Weight),
    billingWeightUnit: s.BillingWeight.UnitOfMeasurement.Code,
  };
}
