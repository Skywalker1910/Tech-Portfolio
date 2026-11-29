# Implemented Features

This document is the source-of-truth inventory for the portfolio’s shipped application features. Items described as optional require the corresponding environment variables or AWS resources.

## Public experience

- Responsive Next.js App Router interface with light-first theming, an optional dark theme for the current visit, reduced-motion support, keyboard focus states, and a skip link.
- Wide desktop navigation preview that summarizes each destination before navigation, plus a compact theme-aware mobile menu.
- About page with animated introduction, career/education timeline, featured projects, technology highlights, career status, and the BB-8 call-to-action banner.
- Filterable Projects gallery with search, technology and status filters, featured-only filtering, distinct project illustrations with gentle animation, project details, GitHub and live-application links, Hugging Face repositories, and case-study cards. My featured About-page projects use the same previews. Technical summaries distinguish implementation details, scoped evaluation results, and limitations; [Project showcase](PROJECT_SHOWCASE.md) documents artwork, historical captures, and methodology.
- Detailed Experience, Education, Skills, Socials, Contact, Notice, and Privacy pages, including mobile timeline layouts that preserve institution branding and content readability.
- My Skills page mirrors only the Skills section of the reviewed bundled resume, not additional tools inferred from projects. Its four categories use solid theme-aware surfaces and readable labels. `lib/resume-skills.ts` is the reviewed transcription; regression tests pin the current PDF hash and inventory so I review both when my resume changes. Local browser checks cover title/chip contrast and wrapping at desktop, 390px and 320px widths in light and dark themes.
- Pointer-only custom cursor behavior so touch devices retain native mobile interaction.
- Live GitHub profile and repository summary through a cached server-side proxy with authenticated-to-public retry and unavailable-state actions.
- Stable resume access at `/api/resume`, backed by a private S3 object when configured and the reviewed bundled PDF otherwise. Authenticated admins can replace it from `/admin/resume` without changing public links.
- AWS Amplify SSR deployment and an optional GitHub Pages static mirror with graceful notices for server-only features.

## BB-8 portfolio co-pilot

- Animated BB-8 chat trigger whose body moves periodically and whose 3D head and eyes react to cursor position, with the chat presented as the RAG-Powered Co-Pilot.
- Persistent overlay chat that remains available while BB-8 navigates between portfolio pages.
- Full-page chat route at `/chat`.
- Friendly portfolio-specific system instructions that distinguish BB-8 from me.
- Short working context: the client and server send at most the latest six messages, while the visible transcript remains available for the browser session.
- Hybrid retrieval over verified portfolio knowledge:
  - OpenAI embeddings and Amazon S3 Vectors semantic retrieval when enabled.
  - Deterministic local keyword fallback if the vector service is disabled or unavailable.
  - Source-page links attached to grounded responses.
- Strict agent actions that can:
  - Navigate to a relevant portfolio page without closing chat.
  - Offer the resume as a direct download.
  - Prepare—but never submit—a contact-form draft from information explicitly provided by the visitor.
- Evidence-aware RAG evaluation suite covering 83 representative questions across career, experience, education, projects, skills, contact, and social information, with Hit@3 and latency reporting.
- My retrieval comparison retains those 83 cases, adds 12 development and 12 held-out cases, reports categories and coverage at fixed 4/6/8, and supports opt-in budgeted answer evaluation with an explicit rubric. My optional adaptive heuristic remains experimental; fixed 4/0.65 is the recommended baseline.

## Live content system

- One serializable content model for projects and experience.
- Published content is served through public APIs and updates the Projects, Experience, and About pages.
- Project controls include draft/published state, gallery ordering, status, tags, highlights, links, and a Featured Work panel for independently selecting and ranking homepage projects. Compact equal-height gallery cards show highlights; expanded views retain full technical evidence. Non-public projects use labelled, reduced-motion-aware concept animations rather than fake application captures.
- Experience controls include draft/published state, ordering, organization details, contributions, technologies, visual accent, and About-timeline placement.
- Bundled content remains available if DynamoDB has not been provisioned or is temporarily unavailable.
- Published live content is incorporated into BB-8’s current RAG corpus during indexing.

## Admin Command Center

- Private `/admin` interface with portfolio-consistent light and dark styling.
- Eight-hour signed `HttpOnly`, `SameSite=Strict` admin session; the raw admin key is not stored in browser storage.
- In-memory login-attempt rate limiting and legacy `x-admin-key` support for local automation.
- Dashboard sections for:
  - Contact messages: search, filtering, read state, sender classification, deletion, and consent-aware links to enhanced visitor journeys.
  - Projects: create, edit, order, publish, draft, and delete.
  - Experience: create, edit, order, publish, draft, and delete.
  - RAG Control: enable semantic retrieval, select fixed or experimental adaptive mode, tune evidence maximum/distance/context budget, inspect index status, and deliberately reindex published content. Retrieval tuning does not reindex or add corpus knowledge.
  - Traffic: 7-, 30-, and 90-day summaries, mandatory country/region reach, consented feature and page performance, optional device/OS/browser/viewport/source breakdowns, numbered returning visits, manual audience labels, timestamped journeys, and purpose-limited BB-8 activity.
  - API Usage: expandable provider hub with a branded OpenAI dashboard for protected request, embedding, token, model, and cost reporting through a server-only Admin API key, optionally scoped to BB-8’s dedicated OpenAI project.

## Data and privacy behavior

- Contact submissions are validated server-side and stored in the contacts DynamoDB table.
- Mandatory first-party telemetry is cookieless and applies to public visits. It records random visitor/session IDs, server timestamp, country/code, and region/code without storing raw IP or creating cross-session recognition.
- Optional basic measurement records page views, engagement duration, device/OS/browser, and viewport bucket after the visitor selects a tier.
- Enhanced analytics requires affirmative opt-in. A random browser ID supports pseudonymous returning-visitor and Visit #2/Visit #3 reporting; a 30-minute-inactivity visit ID groups timestamped page activity and a broad source category/referring hostname.
- Contact submissions made while enhanced analytics is active store only the hashed analytics visitor reference, allowing the private inbox to open the related journey. Basic and essential-only submissions remain unlinked.
- Enhanced traffic sources use the controlled categories Direct, Internal, Search, Social, Professional Network, GitHub, Referral, and Other. Only a validated hostname is retained; complete URLs, query parameters, search terms, and arbitrary campaign values are excluded.
- I can manually classify an enhanced profile as recruiter, hiring manager, technical peer, student, or general visitor. No attribute or behavior performs this classification automatically.
- BB-8 telemetry is off until Basic or Enhanced consent. It records anonymous opens/sessions, outcomes, latency, model/token totals, retrieval status, and country/region/device categories; detailed actions are Enhanced-only. It never stores prompt or response text as analytics.
- The server does not store raw IP addresses, city, county, postal codes, coordinates, device models, fingerprints, form fields, keystrokes, or chat messages as analytics.
- Do Not Track and Global Privacy Control disable optional analytics. Mandatory visitor/session and country/region measurement remains active. Category-specific configurable TTL defaults are 90 days (mandatory and BB-8), 180 days (Basic and Enhanced), and 365 days (contacts).
- The footer exposes persistent Analytics choices so visitors can change tiers after their initial selection.
- Chat transcripts and BB-8 contact drafts use browser `sessionStorage`; application servers do not persist chat transcripts.
- OpenAI requests use `store: false`.
- No advertising, cross-site tracking, or third-party analytics SDK is included.

## Reliability and deployment

- Server-only routes are forced dynamic where required.
- GitHub Pages builds replace API routes with static stubs and display feature-parity notices.
- RAG queries fall back locally on missing configuration or service failure.
- Public content falls back to bundled defaults when the operations table is unavailable.
- Environment variables are written to `.env.production` during Amplify builds for the SSR runtime.
- DynamoDB tables use on-demand billing; analytics deduplication data is automatically expired.

## Technical references

- [System Architecture](ARCHITECTURE.md)
- [AWS Infrastructure](AWS_INFRASTRUCTURE.md)
- [BB-8 RAG System](RAG.md)
- [Visitor Analytics](ANALYTICS.md)
- [Live Content System](CONTENT_SYSTEM.md)
- [Security Model](SECURITY.md)

## Not implemented

The following remain roadmap items and should not be presented as current functionality:

- Blog or long-form writing system.
- Public interactive ML model demos.
- Individual project-detail routes.
- Precise geographic analytics, device fingerprinting, advertising attribution, or cross-site behavioral profiling.
- Multi-user admin accounts or role-based access control.
- Automated visitor-message submission by BB-8.

## October 2026 experience and learning update

- Experience and skills cards use plain neutral title panels in both themes.
- Twelve distinct optimized project illustrations use gentle motion, pause controls and reduced-motion stills. The exact prompts are recorded in `PROJECT_ILLUSTRATIONS.json`.
- Legacy live project records regain bundled Hugging Face model repository URLs.
- Compact mobile analytics choices renew optional consent at version 3.
- Mandatory visits include source category/referring hostname and country/state, with a local GeoLite fallback, stable retries, atomic writes and paginated reporting.
- Command Center exposes location coverage and private, consented prompt review with common contact-detail redaction, outcome/retrieval context, reviewed state, pagination, deletion and 90-day default retention.
- Privacy and Notice explain uses and boundaries. Reviewed visitor text does not automatically become verified RAG knowledge.
