# Cybership Shipping Service

An extensible shipping carrier integration service built in TypeScript. Currently wraps the **UPS Rating API** to fetch normalized shipping rates; designed so additional carriers (FedEx, USPS, DHL) and operations (label purchase, tracking, address validation) can be added without modifying existing code.

## Quick Start

```bash
# Install dependencies
npm install

# Run the test suite (38 integration tests, all stubbed — no API key needed)
npm test

# Type-check
npm run typecheck

# Run the demo (will fail at HTTP without real credentials, but shows the wiring)
npm run demo
```

## Project Structure

```
src/
  domain/
    models.ts          # Carrier-agnostic types: Address, Package, RateRequest, RateQuote
    errors.ts          # Structured ShippingError with error codes
    validation.ts      # Zod schemas for runtime input validation

  http/
    types.ts           # HttpClient interface (swap in a mock for tests)
    fetch-client.ts    # Production implementation using global fetch

  carriers/
    types.ts           # CarrierAdapter interface — the contract every carrier implements
    registry.ts        # CarrierRegistry — register/lookup carriers at runtime

    ups/
      config.ts        # UPS-specific config schema (Zod-validated)
      types.ts         # UPS API request/response shapes (private — never exposed)
      auth.ts          # OAuth 2.0 client-credentials token manager
      client.ts        # UPS HTTP client with auth injection & error translation
      mappers.ts       # Bidirectional mapping: domain ⟷ UPS API types
      rating.ts        # UPS Rating operation (Rate/Shop)
      index.ts         # UpsCarrierAdapter — single entry point for all UPS operations

  config/
    index.ts           # Top-level config aggregator

  shipping-service.ts  # ShippingService — the public orchestrator
  index.ts             # Barrel exports
  demo.ts              # CLI demo showing usage

  __tests__/
    helpers/
      mock-http-client.ts  # Pluggable mock for the HttpClient interface
    fixtures/
      ups-responses.ts     # Realistic stubbed UPS payloads from the API docs
      sample-requests.ts   # Reusable domain-level test inputs
    integration/
      ups-rating.spec.ts   # Rate shopping, single-rate, payload construction, validation
      ups-auth.spec.ts     # Token acquisition, caching, refresh, 401 retry
      ups-errors.spec.ts   # 4xx, 5xx, 429, timeout, network, malformed, not-found
```

## Design Decisions

### 1. Carrier Adapter Pattern

Every carrier implements `CarrierAdapter`, which defines carrier-agnostic operations (`getRates`, and in the future `purchaseLabel`, `trackShipment`, etc.). The `CarrierRegistry` holds all registered adapters. The `ShippingService` dispatches to one or all carriers based on the caller's request.

**Adding FedEx** means writing a `FedExCarrierAdapter` that implements the same interface, registering it, and you're done — zero changes to UPS code or the service layer.

### 2. Internal vs External Type Boundary

The `src/carriers/ups/types.ts` file mirrors the UPS REST API JSON shapes exactly. These are **never exposed** to callers. The mapper layer (`mappers.ts`) translates between these external types and the carrier-agnostic domain models. This means:

- Callers only see `RateQuote`, `Address`, `Package` — never `UpsRatedShipment`.
- If UPS changes their API payload format, only the mapper and UPS types change.

### 3. OAuth Token Lifecycle

`UpsAuthManager` handles the full client-credentials flow:

| Concern | Implementation |
|---------|---------------|
| Acquisition | POST to `/security/v1/oauth/token` with Basic auth |
| Caching | In-memory cached token, reused until near-expiry |
| Refresh buffer | Configurable `tokenRefreshBufferMs` (default 60s) |
| 401 retry | `UpsApiClient` clears the token and retries once on HTTP 401 |
| Testability | Accepts an injectable clock function for deterministic tests |

### 4. Pluggable HTTP Client

The `HttpClient` interface is the sole I/O boundary. Production uses `FetchHttpClient` (Node 18+ global fetch); tests inject `MockHttpClient` which records all requests and dispatches to pre-configured handlers. This makes integration tests fast and deterministic.

### 5. Runtime Validation with Zod

All inputs are validated against Zod schemas **before** any external call. Validation errors are wrapped in `ShippingError` with code `VALIDATION_ERROR` and structured field-level details. The UPS config is also Zod-validated at construction time.

### 6. Structured Error Handling

Every failure mode has a specific `ShippingErrorCode`:

| Code | When |
|------|------|
| `VALIDATION_ERROR` | Input fails schema validation |
| `AUTHENTICATION_ERROR` | OAuth token acquisition fails |
| `CARRIER_API_ERROR` | UPS returns 4xx/5xx with error payload |
| `RATE_LIMIT_ERROR` | UPS returns 429 |
| `NETWORK_ERROR` | Connection refused, DNS failure, etc. |
| `TIMEOUT_ERROR` | Request exceeds configured timeout |
| `MALFORMED_RESPONSE` | Response doesn't match expected structure |
| `CARRIER_NOT_FOUND` | Requested carrier ID not registered |
| `CONFIGURATION_ERROR` | Missing/invalid config values |

Errors carry `carrier`, `statusCode`, and `details` for programmatic handling. They serialize cleanly to JSON via `toJSON()`.

### 7. Operation Extensibility

Within a carrier, operations are separate service classes (`UpsRatingService`, and future `UpsShippingService`, `UpsTrackingService`). The `UpsCarrierAdapter` composes them. Adding a new UPS operation means:

1. Create a new service class (e.g. `UpsTrackingService`)
2. Add a method to `CarrierAdapter` interface
3. Wire it into `UpsCarrierAdapter`

Existing operations remain untouched.

## Environment Variables

Copy `.env.example` to `.env` and fill in your UPS developer credentials:

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `UPS_CLIENT_ID` | Yes | — | UPS OAuth client ID |
| `UPS_CLIENT_SECRET` | Yes | — | UPS OAuth client secret |
| `UPS_ACCOUNT_NUMBER` | Yes | — | UPS shipper account number |
| `UPS_BASE_URL` | No | `https://onlinetools.ups.com` | API base URL (use `https://wwwcie.ups.com` for sandbox) |
| `UPS_TIMEOUT` | No | `30000` | Request timeout in ms |
| `UPS_TOKEN_REFRESH_BUFFER_MS` | No | `60000` | Refresh token this many ms before expiry |

## Testing

All 38 integration tests run against stubbed HTTP responses derived from the UPS Rating API documentation. No API key is required.

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # Coverage report
```

The tests verify:
- Request payloads are correctly built from domain models
- Successful responses are parsed and normalized into internal types
- Auth token lifecycle works (acquisition, reuse, refresh on expiry, 401 retry)
- All error scenarios produce the correct structured errors

## What I Would Improve Given More Time

1. **Retry with exponential backoff** — Currently network errors and 5xx responses fail immediately. A retry policy (with jitter) would improve resilience.

2. **Logging** — Inject a structured logger (e.g. pino) for request/response tracing, token lifecycle events, and error diagnostics.

3. **Rate response caching** — Cache rate quotes with a short TTL to reduce API calls for identical shipments.

4. **Negotiated rates** — The UPS API supports negotiated/account-specific rates via `NegotiatedRatesIndicator`. The mapper could prefer `NegotiatedRateCharges.TotalCharge` when present.

5. **Time-in-Transit enrichment** — Use the `Shoptimeintransit` request option to include transit time data alongside rates.

6. **Additional carriers** — Implement FedEx and USPS adapters to demonstrate the extensibility pattern end-to-end.

7. **Additional UPS operations** — Implement label creation, tracking, and address validation operations.

8. **OpenTelemetry tracing** — Instrument HTTP calls with spans for distributed tracing.

9. **Circuit breaker** — Wrap carrier calls in a circuit breaker to fail fast when a carrier's API is down.

10. **NestJS / Express integration** — Wrap the service layer in an HTTP API with dependency injection for production deployment.
