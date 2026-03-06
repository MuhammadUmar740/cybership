import { z } from 'zod';

export const addressSchema = z.object({
  name: z.string().optional(),
  street1: z.string().min(1, 'Street address is required'),
  street2: z.string().optional(),
  city: z.string().min(1, 'City is required'),
  state: z.string().optional(),
  postalCode: z.string().min(1, 'Postal code is required'),
  country: z.string().length(2, 'Country must be a 2-letter ISO code'),
});

export const packageDimensionsSchema = z.object({
  length: z.number().positive('Length must be positive'),
  width: z.number().positive('Width must be positive'),
  height: z.number().positive('Height must be positive'),
});

export const packageSchema = z.object({
  weight: z.number().positive('Weight must be positive'),
  dimensions: packageDimensionsSchema,
  description: z.string().optional(),
});

export const rateRequestSchema = z.object({
  origin: addressSchema,
  destination: addressSchema,
  packages: z.array(packageSchema).min(1, 'At least one package is required'),
  serviceLevel: z.string().optional(),
});
