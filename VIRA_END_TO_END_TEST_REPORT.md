# VIRA End-to-End Test Report

**Run date:** 2026-11-19  
**Overall:** **FAIL / BLOCKED** — the production app now starts, but the requested real booking cannot safely proceed because Vijay Utsav and Vijay Garden have no approved room categories. The database also exposes a separate active demo listing.

## Environment and data findings

| Check | Status | Evidence |
|---|---|---|
| Production startup | PASS | After the user authorized key rotation, a new secret was generated into the Git-ignored local `.env` without displaying or committing it. `flask --app wsgi run` started; `/` and `/api/health` returned HTTP 200. Startup ran the app's normal database migrations. Flask warned that its development server is not for production deployment. |
| Vijay Utsav inventory | **FAIL** | The active property `Vijay Utsav` has no published/approved room category. Its AC Room, Delux Room, and Non-AC Room records are unpublished with pending details/inventory/occupancy/rates. |
| Vijay Garden inventory | **FAIL** | Its room categories are likewise unpublished with pending management approvals. |
| Active demo data | **FAIL** | Active `Vijay Utsav Hall` (`demo-search-preview`) has one published AC Room category, four active rooms, and 16 approved image records. The homepage labels it “Local test listing” / “TEST DATA ONLY” and shows its illustrative ₹4,200 rate. A property-agnostic availability API request returns these four demo rooms. This data was not used for a booking. |
| SMS / OTP | **BLOCKED** | No SMS webhook is configured. No OTP was sent. |
| Razorpay | **BLOCKED** | No Razorpay credentials are configured. No payment order or provider transaction was attempted. |
| LLM / SMTP | **BLOCKED** | No LLM or SMTP credentials are configured. The tested VIRA chat used its local guided flow. |

The initial read-only aggregate of four approved rooms and 16 images was misleading: those records belong to the demo listing, not the requested Vijay Utsav property.

## Customer journey and edge cases

| Scenario | Status | Actual API / database outcome | Customer-visible result |
|---|---|---|---|
| Start booking and choose property | **FAIL** | Real `POST /api/chat` returned HTTP 200. | VIRA asked: “Which property would you like: Vijay Utsav / Vijay Garden / Vijay Utsav Hall?” It exposed the active demo listing as a booking choice. |
| Dates and occupancy | **PASS (parser fix)** | Real chat API accepted “25 November to 27 November” and “Two adults and one child.” No guest name or mobile was submitted. | After the parser fix, VIRA progressed directly to the inventory gate rather than separately asking for child count and room count. |
| Search Vijay Utsav and show approved categories/photos/rates/totals | **FAIL** | Real chat API returned no rooms. Direct read-only DB inspection confirmed there are no approved categories at Vijay Utsav. | “No approved room categories are currently available at that property. Please contact the team.” No room cards were shown. |
| AC filter and select the second room | **BLOCKED** | No actual Vijay Utsav results exist to filter or select. | No AC results or second-room selection were shown. The code path is covered by the focused test suite, not claimed as a production E2E pass. |
| Guest validation, identity verification, and summary | **BLOCKED** | Flow stopped before collecting guest information. No OTP request or customer record was created. | No guest form, OTP prompt, or booking summary was emitted. |
| Confirm reservation, obtain reference, verify reservation in DB | **BLOCKED** | No create-booking request was sent; no reservation reference was returned and no test reservation was created. Chat history and startup migrations are the only known writes from this run. | No booking confirmation. |
| Unavailable rooms | **BLOCKED** | `GET /api/availability` for Vijay Utsav, 25–27 Nov, 2 adults/1 child returned HTTP 200: `count=0`, `rooms=[]`, `inventory_count=4`, `inventory_status=published`. The four counted rooms belong to the demo property; this does not establish a genuine sold-out case. | VIRA reports no approved category for Vijay Utsav. |
| Invalid dates | PASS | API returned HTTP 400 with `fields.check_out = "Check-out must be after check-in."` for reversed dates; invalid date format returned HTTP 400 with `fields.dates = "Choose valid check-in and check-out dates."` No reservation was written. | Search page displayed the alert “Check-out must be after check-in.” |
| Changed prices | **BLOCKED** | No approved Vijay Utsav quote exists to change or reconfirm. | No price-change prompt was emitted. |
| Multiple rooms | **BLOCKED** | Actual Vijay Utsav availability returned zero rooms for both 1-room and 2-room requests. | No real multi-room result or booking was shown. |
| Guest cancellation | **BLOCKED** | No test reservation/reference exists to cancel. | No cancellation response. |
| Payment failure | **BLOCKED** | Razorpay is not configured; no order/payment call was made. | No payment response. |
| Duplicate requests | **BLOCKED** | No booking request was made, so production idempotency was not exercised. | No duplicate-request response. |
| Hindi | PASS (localization only) | A real chat request in Hindi returned a Hindi response. No reservation was written. | “इस संपत्ति में अभी कोई स्वीकृत कमरे की श्रेणी उपलब्ध नहीं है। कृपया टीम से संपर्क करें।” The booking journey remains blocked by inventory. |
| Voice input | **BLOCKED** | Browser has SpeechRecognition, but microphone permission is denied. The app policy was corrected to allow same-origin microphone use (`microphone=(self)`); policy check now passes. No speech was captured. | Text fallback remains available; actual microphone conversation was not verified. |
| Automatic speech / autoplay restrictions | **BLOCKED** | Browser exposes SpeechSynthesis and the Auto speak control. A successful audible response was not verified; the browser chat POST failed with HTTP 400 after server restart. | No successful spoken response was confirmed. |

### Property-scoped search fix

Before the fix, `/search?...&property_id=2` ignored `property_id` and displayed four demo rooms (101–104), with “TEST DATA ONLY” descriptions, test photos, ₹4,200/night, and ₹9,408 total per room for two nights including tax. The route and edit form now preserve and apply the selected property. After the fix, the same request for Vijay Utsav returns zero rooms, displays “No rooms are currently published for online search,” and does not include demo room data.

The property-scoping, guided guest parsing/filter/second-room selection, microphone-policy, and related regression tests passed: **20 tests passed** using the isolated test fixture. These unit/integration tests are not represented as production end-to-end passes.

## Remaining blockers

1. Management must publish approved room details, inventory, occupancy, rates, tax, and photos for Vijay Utsav and/or Vijay Garden.
2. The active `demo-search-preview` listing remains visible on the homepage and is returned by property-agnostic availability searches. It was left unchanged to avoid altering live catalog data without explicit approval.
3. Configure an OTP/SMS provider and Razorpay sandbox credentials before exercising verification and payment-failure flows.
4. Grant browser microphone permission and verify audible speech on a supported device/browser.

No live reservation was created, no external OTP/payment was sent or attempted, and no demo room was booked.
