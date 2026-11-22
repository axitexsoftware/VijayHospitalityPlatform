# VIRA Architecture Assessment

Assessment date: 2026-11-19

## Project boundaries

The working project is the existing Vijay Hospitality Platform. The supplied
`VIRA-integration-hp.zip` is a patch bundle under `hp/`, not a second runnable
application: it has no `wsgi.py`, dependency manifest, or standalone test
fixtures. Its README assumes that it will be applied to an existing Flask
hotel application.

## Main application

- **Runtime:** Flask application factory in `app/__init__.py`, exposed by
  `wsgi.py`; configuration is loaded from environment variables and `.env`.
- **Persistence:** SQLite with numbered SQL migrations in `migrations/`.
  Migrations `001`–`007` define the existing hotel, booking, payment,
  conversation, guest-enquiry, inventory-publication, media, and configuration
  schema.
- **Routes:** `app/blueprints/public.py` serves the website and guest booking
  pages; `app/blueprints/api.py` serves availability, booking, payment, media,
  and chat APIs; `app/blueprints/admin.py` serves staff and owner workflows.
- **Business services:** `app/services/booking.py` validates stays, filters
  live inventory, quotes prices/taxes, and creates reservations inside a
  transaction. `dynamic_pricing.py`, `payments.py`, `notify.py`, `media.py`,
  `reports.py`, and `ai.py` provide related services.
- **Availability controls:** Categories and inventory must pass management
  publication checks. Search uses active rooms and existing reservations/room
  nights; pricing and tax are computed by the booking service. Unapproved
  inventory, rates, occupancy, tax, or photographs are not safe to present as
  confirmed.
- **Booking controls:** The reservation service prevents conflicting bookings
  in application logic and with the `(room_id, night)` database key. Existing
  web flows support booking management and Razorpay payment verification.
- **AI receptionist:** `app/services/ai.py` combines a provider-backed
  function-calling assistant with a local guided English/Hindi booking flow.
  Conversation records are stored in `ai_conversations` and `ai_messages`.
  Existing operations include live availability, room details, reservation
  creation, booking lookup/modification/cancellation, and human handover.
  The local booking flow supports one room and Pay at Hotel; multi-room stays
  continue through the existing search flow.
- **Customer UI:** `app/templates/public/base.html` embeds the VIRA widget;
  `app/static/js/chat.js` implements text chat and optional browser-native
  speech recognition/synthesis. Public pages, search, booking, lookup, and
  booking management already exist.
- **Tests:** `tests/` contains booking, configuration, media/pricing, payments,
  AI, web, and room-panorama tests.

## Supplied archive

The archive contains 20 files under `hp/`. Reusable candidates are its
VIRA-specific `vira_tools.py`, `otp.py`, `voice.py`, and widget assets.
Its `api.py`, `ai.py`, `booking.py`, and `notify.py` overlap with working
modules in the main project and are not drop-in replacements. The archive's
`migrations/002_vira_agent.sql` also assumes an existing schema even though
the main project already has a different migration numbered `002` and
continues through `007`. Its test suite imports fixtures not included in the
archive, and its documented dependencies are absent.

## Integration and deployment evidence

- No external AI, Razorpay, SMTP, WhatsApp, or SMS credentials are configured
  in the current environment. No live provider calls can be verified here.
- Browser speech depends on browser support, a secure page, and user microphone
  permission. It is not equivalent to a tested hosted voice service.
- The current full suite, run with `APP_ENV=development` to isolate test setup
  from the local production-mode `.env`, ran 75 tests: 72 passed; 2 failed and
  1 errored. The report failures are caused by the pre-existing missing
  `financial_period` implementation in `app/services/reports.py` and are
  outside the VIRA integration. Running without the mode override additionally
  causes two test-setup errors because those tests provide short secret keys
  while inheriting production mode.
- No live browser or provider sandbox verification has been performed.

## Integration decision

Keep the main app factory, database, migrations, route contracts, booking
service, payment service, and publication rules authoritative. Reuse
VIRA-specific ideas only through narrow adapters and tests against these
existing contracts. Do not copy the archive migration or replace overlapping
routes/services wholesale.
