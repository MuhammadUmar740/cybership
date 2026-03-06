import { z } from "zod";

export const upsConfigSchema = z.object({
  clientId: z.string().min(1, "UPS_CLIENT_ID is required"),
  clientSecret: z.string().min(1, "UPS_CLIENT_SECRET is required"),
  accountNumber: z.string().min(1, "UPS_ACCOUNT_NUMBER is required"),
  baseUrl: z.string().url().default("https://onlinetools.ups.com"),
  timeoutMs: z.number().positive().default(30_000),
  tokenRefreshBufferMs: z.number().nonnegative().default(60_000),
});

export type UpsConfig = z.infer<typeof upsConfigSchema>;

export function loadUpsConfigFromEnv(): UpsConfig {
  return upsConfigSchema.parse({
    clientId: process.env.UPS_CLIENT_ID,
    clientSecret: process.env.UPS_CLIENT_SECRET,
    accountNumber: process.env.UPS_ACCOUNT_NUMBER,
    baseUrl: process.env.UPS_BASE_URL || undefined,
    timeoutMs: process.env.UPS_TIMEOUT
      ? Number(process.env.UPS_TIMEOUT)
      : undefined,
    tokenRefreshBufferMs: process.env.UPS_TOKEN_REFRESH_BUFFER_MS
      ? Number(process.env.UPS_TOKEN_REFRESH_BUFFER_MS)
      : undefined,
  });
}
