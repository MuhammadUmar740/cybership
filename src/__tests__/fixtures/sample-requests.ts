import type { RateRequest } from '../../domain/models';

export const DOMESTIC_RATE_REQUEST: RateRequest = {
  origin: {
    name: 'Test Shipper',
    street1: '123 Main St',
    city: 'Timonium',
    state: 'MD',
    postalCode: '21093',
    country: 'US',
  },
  destination: {
    name: 'Test Recipient',
    street1: '456 Oak Ave',
    city: 'Alpharetta',
    state: 'GA',
    postalCode: '30005',
    country: 'US',
  },
  packages: [
    {
      weight: 5,
      dimensions: { length: 10, width: 7, height: 5 },
    },
  ],
};

export const MULTI_PACKAGE_REQUEST: RateRequest = {
  ...DOMESTIC_RATE_REQUEST,
  packages: [
    { weight: 3, dimensions: { length: 10, width: 8, height: 6 } },
    { weight: 2, dimensions: { length: 6, width: 4, height: 4 } },
  ],
};

export const GROUND_ONLY_REQUEST: RateRequest = {
  ...DOMESTIC_RATE_REQUEST,
  serviceLevel: 'ground',
};
