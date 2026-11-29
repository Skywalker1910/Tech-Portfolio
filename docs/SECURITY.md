# Security Model

## Security objectives

The portfolio protects server credentials, private contact submissions, live content mutations, RAG operations, and analytics journeys while keeping the public application resilient when optional services fail.

## Trust boundaries

```mermaid
flowchart LR
    Browser[Untrusted browser input] --> PublicAPI[Validated public APIs]
    Browser --> AdminLogin[Admin session endpoint]
    AdminLogin --> SignedCookie[Signed HttpOnly cookie]
    SignedCookie --> ProtectedAPI[Protected admin APIs]

    PublicAPI --> Services[Approved AWS/external services]
    ProtectedAPI --> Services
    Services --> DynamoDB[(DynamoDB)]
    Services --> Vectors[(S3 Vectors)]
    Services --> OpenAI[OpenAI]
    Services --> GitHub[GitHub]
```

The browser is never trusted to authorize a mutation, determine an AWS resource, or validate a model-produced action. Route handlers and server libraries form the enforcement boundary.

## Admin authentication

1. I submit `ADMIN_KEY` to `POST /api/admin/session`.
2. The server compares it with constant-time `timingSafeEqual`.
3. A successful login receives a signed token containing an eight-hour expiration.
4. The token is stored in the `portfolio_admin_session` cookie.
5. The cookie is `HttpOnly`, `SameSite=Strict`, scoped to `/`, and `Secure` in production.
6. Every protected route verifies the signature and expiration.

The raw admin key is not stored in browser storage. `ADMIN_SESSION_SECRET` signs the cookie; if omitted, the implementation falls back to `ADMIN_KEY`. A dedicated signing secret is preferred because it separates login and session-signing responsibilities.

The legacy `x-admin-key` request header remains accepted for controlled automation and backward compatibility. It should not be used by public browser code.

This authentication model is intentionally designed for my single-admin workflow. It does not provide multiple identities, role-based access control, password recovery, or audit attribution. If I add those requirements, I will need a managed identity system such as Amazon Cognito.

## Rate limits

| Surface | Current protection |
|---|---|
| Admin login | Eight failed attempts per IP per ten-minute in-memory window |
| BB-8 chat | 20 requests per IP per one-minute in-memory window |
| Analytics | 120 events per IP per one-minute in-memory window and 4 KiB body cap |

These controls are process-local and reset when an Amplify compute instance is recycled. They reduce accidental or small-scale abuse but are not a distributed rate-limiting or web-application-firewall substitute.

Request IPs used for rate limiting remain in volatile memory and are not written to the application databases.

## Input validation

- Chat history has strict role, message-count, per-message length, and total-character limits.
- Model tools use strict JSON schemas and server-side allow lists for routes and action types.
- Contact drafts are length-limited and can only prefill the form; BB-8 cannot submit it.
- Contact submissions require all fields and a syntactically valid email address.
- Content mutations normalize text, arrays, enums, IDs, numbers, and URLs.
- Analytics accepts only public paths, known event types, bounded durations, UUID-shaped identifiers, and allow-listed source/audience values.
- Admin APIs independently verify authorization before reading or mutating protected data.

## Secret and AWS credential handling

- `OPENAI_API_KEY`, `OPENAI_ADMIN_KEY`, admin secrets, AWS credential overrides, and `GITHUB_TOKEN` are server-only.
- `NEXT_PUBLIC_*` is reserved for values intentionally exposed to the browser.
- Production AWS access is designed to use the Amplify SSR compute role and temporary credentials.
- Long-lived `APP_AWS_ACCESS_KEY_ID` and `APP_AWS_SECRET_ACCESS_KEY` values should be absent from Amplify when the compute role is attached and verified.
- IAM permissions are scoped to the two DynamoDB tables and configured S3 Vectors index.
- `.env.local` and generated `.env.production` files are excluded from version control.

Detailed resource policies and runtime mapping are maintained in [AWS Infrastructure](AWS_INFRASTRUCTURE.md).

## BB-8 safety boundary

BB-8 receives verified retrieved context plus a short conversation window. OpenAI requests use `store: false`. My application does not save chat transcripts server-side; the visible transcript remains in same-tab `sessionStorage`. With Basic or Enhanced consent, first-party BB-8 telemetry stores only hashed anonymous visitor/session/chat references, opens, outcomes, latency, model/token totals, retrieval status, and coarse country/region/device categories. Detailed actions are Enhanced-only.

Model-generated function calls are treated as untrusted suggestions. The server validates them into one of three constrained actions:

- Navigate to an allow-listed portfolio route.
- Offer the stable `/api/resume` endpoint. It serves the private configured S3 object or falls back to the reviewed bundled PDF.
- Prefill bounded contact fields for visitor review.

Actions execute in the browser. Contact submission always requires the visitor’s explicit final action.

## Data privacy controls

- Mandatory random visitor/session identity and country/region measurement are cookieless and always on for public visits; without Enhanced consent the identity is session-scoped.
- Basic page/device analytics is optional and does not create a persistent visitor profile.
- Enhanced journey analytics requires opt-in and stores hashes of random browser UUIDs.
- Do Not Track and Global Privacy Control disable the optional tiers; mandatory country/region measurement remains active.
- Analytics excludes raw IP persistence, city, county, postal code, coordinates, hardware model, device fingerprint, form content, keystrokes, and chat responses. Consented redacted latest prompts use an isolated review family without identity or location fields.
- Contact submissions are stored separately from content and analytics.
- Audience classification is a manual annotation I apply, never an automated inference.
- Centralized configurable TTL defaults are 90 days for mandatory and BB-8 telemetry, 180 days for Basic and Enhanced Analytics, and 365 days for contacts.

See [Visitor Analytics](ANALYTICS.md) and the public `/privacy` page for the complete data flow.

## External-service isolation

| Service | Data sent | Failure containment |
|---|---|---|
| OpenAI | Short chat window, retrieved portfolio context, or indexing chunks | Chat/index action fails; public navigation remains available |
| Amazon S3 Vectors | Query embedding or indexed vector records | Retrieval falls back locally |
| DynamoDB | Contact, content, settings, status, or analytics records | Affected feature fails or falls back without blocking unrelated pages |
| GitHub API | Public profile/repository request | Social cards show fallback actions |

## Security limitations and future controls

- Admin authentication is not suitable for multiple operators.
- Rate limiting is not distributed across compute instances.
- The public contact endpoint does not yet include CAPTCHA or dedicated spam scoring.
- There is no centralized security-event or application-error monitoring service.
- Static GitHub Pages cannot enforce server-side feature parity and therefore disables backend-dependent behavior.

Material security changes must update this document, [API Reference](API.md), [AWS Infrastructure](AWS_INFRASTRUCTURE.md), and the public Notice/Privacy pages when data handling changes.

Prompt review is protected by the same admin-session checks as the Command Center. It stores only the latest submitted prompt after current-version Basic/Enhanced consent, with pattern-based redaction and BB-8 TTL. User text is never automatically treated as verified knowledge. Storage failures do not break chat and do not log prompt-bearing provider errors.
