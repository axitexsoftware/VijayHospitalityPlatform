# VIRA Implementation Plan

Implementation sequencing for the existing Vijay Hospitality Platform.
The application already contains substantial VIRA, booking, payment, and
public-site functionality; this plan distinguishes existing work from new
integration rather than importing a parallel application.

## Phase 1 — Architecture and compatibility assessment

- Inspect the main app, services, migrations, templates, static assets, tests,
  configuration, and the supplied archive.
- Identify authoritative existing services and migration conflicts.
- Record unconfigured providers and baseline test failures.
- **Status: complete.** See `VIRA_ARCHITECTURE_ASSESSMENT.md` and
  `VIRA_INTEGRATION_GAP_ANALYSIS.md`.

## Phase 2 — Live room cards and speech preference

- Return real availability results from the current conversation only.
- Include approved room images and database-derived descriptions, amenities,
  occupancy, rates, taxes, and totals.
- Render accessible cards with a room-selection action that continues the
  existing guided flow.
- Add an explicit automatic-speech toggle. Enable it by default only after the
  guest explicitly enters voice mode; preserve manual playback, cancellation,
  and text fallback.
- Add focused tests for structured chat results, approved media, and the
  response preference UI contract.
- **Status: implementation and automated tests complete; full browser-driven
  room selection remains pending.**

## Phase 3 — OTP and customer-directed online payments

- Design a narrow OTP service with rate limits, expiry, retry limits, provider
  delivery status, and tests; do not add a simulated OTP.
- Connect guest payment initiation to the existing Razorpay order and verified
  payment services without trusting browser success events.
- Keep policy and authorization checks in server-side services.
- **Status: implemented and locally tested.** SMS OTP is conditional on
  `SMS_WEBHOOK_URL`; Razorpay can collect an outstanding balance for a
  confirmed Pay at Hotel reservation from its booking page. External delivery
  and gateway verification still require configured provider credentials.

## Phase 4 — Booking management and human handover

- Extend existing booking verification only with a real identity challenge
  appropriate to the deployment.
- Add an auditable staff assignment, response, takeover, and resolution
  lifecycle for AI conversations; notify guests only on confirmed delivery.
- Reuse existing staff roles and notification services.
- **Status: not implemented.** Requires workflow and authorization design.

## Phase 5 — Concierge UI and public-site validation

- Complete accessible room selection, welcome/prompt controls, mobile layouts,
  and progressive fallback behavior using the existing templates and styles.
- Verify public pages and chat behavior in a real browser at desktop and mobile
  sizes.
- **Status: partial.** The current public site and responsive widget remain in
  place. Standard and simulated unsupported speech APIs, text fallback, and a
  form-submission fallback were exercised in a browser; actual microphone and
  speech playback, room selection, and full mobile validation remain pending.

## Phase 6 — Verification and deployment readiness

- Run focused tests and the full test suite with test mode isolated from
  production `.env` settings.
- Address baseline test failures in a separate, scoped change.
- Exercise AI, Razorpay, SMS/OTP, email, and WhatsApp only in their configured
  test environments; verify migration, HTTPS, logs, backups, and secrets
  handling before deployment.
- **Status: pending.** No external credentials are configured in this
  environment.
