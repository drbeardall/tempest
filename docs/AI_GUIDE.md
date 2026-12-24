# Optional Claude explanation guide

Reviewed: December 23, 2026.

The app always has an offline-capable, deterministic local guide. The optional server endpoint adds general Claude explanations when an owner deliberately configures it and the user consents to sending the question. It does not receive the user's Health check-in, route, coordinates, weather snapshots, history samples, or other app state. It must not be described as a live safety monitor or a clinical decision service.

## Configuration

Configure these **server-only** environment variables in your private deployment's secret settings or an uncommitted `.env.local` for development:

| Variable | Required | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Yes | Developer key authorized to use the chosen Claude model. Never use a `NEXT_PUBLIC_` prefix. |
| `ANTHROPIC_MODEL` | Yes | Exact model identifier available to your account. No model alias is hard-coded into the app. |
| `VEYENTRA_GUIDE_ACCESS_TOKEN` | Yes | A separate randomly generated private access token, 32–256 characters. This authorizes the owner to use this application's endpoint; it is **not** the Anthropic key. |
| `ANTHROPIC_API_VERSION` | No | Explicit API version; defaults to `2026-10-21`, checked against official documentation on the review date. |
| `ANTHROPIC_WORKSPACE_ID` | No | Workspace selector when the API credential requires one. |

Generate the owner token with your password manager or a standard cryptographic random generator. Store it in the deployment's secret manager. Do not commit either secret, embed either one in a generated mobile bundle, or place either in public environment variables. The web owner-token field uses in-memory React state and does not intentionally persist the token. A browser extension, compromised page, or shared device can still expose information entered in the browser.

After configuration, restart the local server or redeploy. In the Guide view, enter the owner access token, explicitly consent to sending the question, and ask a general explanation question. The provider can charge the configured account for an actual request. No paid requests were made during implementation or verification.

Until all three required values are configured, the endpoint returns an honest `503` error and the local guide remains available. Configuration alone does not enable notifications, background monitoring, automatic emergency contact, or access to any personal health record.

## HTTP contract

`POST /api/guide`

```http
Content-Type: application/json
Authorization: Bearer <private-owner-access-token>
```

```json
{"question":"How should I prepare a small everyday weather kit?","consent":true}
```

Only these two JSON properties are accepted. Questions must be plain text, 2–2,000 characters, within a 4,096-byte request body. External URL inputs are rejected. The endpoint does not retrieve web pages, execute tools, send communications, or take actions on the user's behalf.

Success is `{ "answer": "..." }`. Failure is `{ "error": "..." }`. Responses use `Cache-Control: no-store`. The status codes distinguish invalid input (`400`, `413`, `415`), authentication (`401`), origin mismatch (`403`), rate/concurrency limits (`429`), provider failure (`502`), unavailable configuration (`503`), and provider timeout/cancellation (`504`). A request already cancelled by the client receives `499`; body timeout/cancellation receives `408`.

The optional guide's success response is plain text. Render it as text; do not insert model output as HTML or interpret it as executable code, a command, a verified notice, or an instruction for another tool.

## Boundaries implemented

- Clinical questions and obvious emergency descriptions take fixed response paths without contacting a model. Health measurements and warning signs belong in the separate deterministic Health check-in. The guide does not prescribe medication or individual drinking quantities.
- Crime, traffic, surf, contamination, and similar questions cannot become fabricated live feeds. Historical evidence remains dated context and cannot establish an individual's criminality, victimization, route safety, or today's water quality.
- The server prompt explicitly rejects safety clearance, invented readings/probabilities/citations, personal intake formulas, tool use, prompt substitution, and claims to have checked external systems.
- Model output must be a completed assistant text response. Tool-use responses, incomplete responses, empty responses, unsupported content, oversized bodies, and some clearly unsafe or malformed statements are rejected.
- The optional provider is only `https://api.anthropic.com/v1/messages`. Redirects are rejected. The user cannot select an endpoint, model, provider credential, system instruction, or tool list through this API.
- An `Origin` header, when present, must match the request origin. This is supplementary protection; the private bearer token is always required. Browser CORS permissions are not enabled.
- Authentication uses the platform's constant-time comparison primitive for equal-length tokens. Provider errors are replaced with generic messages rather than forwarding response bodies or credentials.
- Each running server instance permits six valid requests per minute and one concurrent provider request. Provider calls have a 20-second abort timeout, a 600-token generation cap, and a 65,536-byte response cap. Request body reading is limited to five seconds. There is no automatic paid retry.

These are practical controls for a private, single-owner deployment. They do not prove that every model answer is correct or that every harmful formulation is recognized. The output filter is a conservative heuristic, not a clinical validation layer. The local planning and Health engines remain authoritative for their supported rules; official emergency instructions and qualified professional advice take priority.

## Deployment and privacy limits

The in-memory rate budget resets when a process restarts and is independent across server instances. Before inviting multiple users or making the service broadly accessible, replace the shared owner token with individual authentication, add a shared rate/cost budget, configure the provider's spending limits, and review consent, retention, and incident response. Do not advertise the present limiter as a global quota.

The implementation does not log question bodies, authorization headers, provider keys, or provider error bodies. Hosting infrastructure and the selected provider have their own data-handling policies. Review those policies and deployment logging settings before entering sensitive material. The consent applies to the current question; the app does not automatically upload health data or background context.

The endpoint needs an online server with access to the official API. It cannot make cloud AI available offline. Local templates, cached views, and deterministic calculations remain available according to the app's own offline behavior.

## Verification

`tests/guide-api.test.mjs` uses mocked `fetch` responses and standard `Request` / `Response` objects. It covers missing/weak configuration, wrong token, origin checks, consent, schema validation, size bounds, clinical boundaries, official endpoint and request shape, rate limiting, concurrent requests, upstream errors, incomplete/tool/unsafe output, timeout release, and client cancellation.

Run the API tests without any API key or model call:

```sh
node --experimental-strip-types --test tests/guide-api.test.mjs
```

The shared domain suite separately verifies Health, water arithmetic, historical provenance, and the precedence of severe official alerts across local-guide topics:

```sh
node --experimental-strip-types --test tests/domain.test.mjs
```

No test claims to establish medical-device performance, emergency-service reliability, regulatory approval, or zero defects.

## Official API references

- [Claude API overview](https://platform.claude.com/docs/en/api/overview): service origin and Messages endpoint.
- [Create a Message](https://platform.claude.com/docs/en/api/messages/create): request headers, model selection, message content, token cap, and response structure.
- [Developer API keys](https://platform.claude.com/docs/en/manage-claude/api-keys): server credential and workspace configuration.
- [Migration to API version 2026-10-21](https://platform.claude.com/docs/en/api/migration-2026-10-21): version-specific parameter behavior. This implementation does not send `temperature`, `top_p`, or `top_k`.
