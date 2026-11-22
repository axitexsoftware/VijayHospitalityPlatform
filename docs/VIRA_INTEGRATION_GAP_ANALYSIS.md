# VIRA Integration Gap Analysis

Assessment date: 2026-11-19

| Area | Existing implementation | Gap / dependency |
|---|---|---|
| Live availability and prices | VIRA's local and provider-backed paths use the existing booking search and pricing/tax engine; unpublished data is blocked. Chat results include structured room cards with approved photos, amenities, occupancy, tax, and selection controls. | Browser-driven room-card selection and voice behavior still need real-browser verification. |
| Conversation context | Persistent conversations and a guided local booking flow retain property, dates, occupancy, room count, category, selection, and guest contact details. | Natural-language extraction is intentionally limited; broad general-answer quality requires an LLM provider and credentials. |
| Single-room booking | Existing reservation service, current availability/price recheck, explicit confirmation, reference generation, and configured notifications are used. When `SMS_WEBHOOK_URL` is configured, VIRA requires a short-lived SMS OTP before confirmation. | Without the optional SMS configuration, phone ownership is not challenged. OTP and outbound notifications have not been verified against a live provider. |
| Multi-room booking | Existing public search flow supports room-count availability. VIRA links guests to it rather than creating a partial booking. | No single multi-room conversational reservation workflow is verified; current public flow handles rooms as separate reservations. |
| Booking management | Provider-backed VIRA tools can look up, modify, and cancel with booking reference and phone; the public booking-management workflow exists. | OTP is not a second factor for management operations. Receipt/refund self-service through VIRA and broader authorization workflows are not implemented. |
| Payment safety | Existing Razorpay orders, signature verification, webhooks, idempotent payment records, and staff payment workflows exist. Confirmed Pay at Hotel bookings can pay their outstanding balance from the secure booking page. | VIRA does not initiate checkout in the chat. Razorpay credentials are absent, so provider checkout remains unverified. |
| Voice | Browser-native speech recognition and synthesis, English/Hindi selection, microphone permission handling, text fallback, playback controls, and an auto-speech preference exist. | Browser behavior and the full room-card journey still need real-browser verification. |
| Human handover | VIRA can mark conversations for handover; staff can review conversations and close them. Guest enquiries have a separate status workflow. | No complete assignment, staff response/takeover, customer notification-on-confirmed-delivery, or resolution queue for AI conversations. |
| UI | Public pages and responsive chat widget exist with language, suggested prompts, voice controls, auto-speech preference, and structured selectable room cards. | Attachments, minimize control, expanded mobile mode, and a server-persisted language preference are not implemented. Website and browser behavior still need independent validation. |
| Archive integration | Archive includes OTP, voice-service, and VIRA tool modules as reference material. | Archive is incomplete and overlaps existing services/routes/schema. It must not be copied wholesale; archive migration 002 is not compatible by filename or assumed schema without a migration review. |
| Operational readiness | Environment variables and deployment guidance exist. | External provider credentials and approved live inventory/rates are environment/property dependencies. Current integration status does not establish sandbox or production readiness. |
| Test status | Existing unit/API tests cover booking, payments, local/provider-backed AI behavior, language paths, publication gates, and web pages. | Full baseline is not green: production-mode test setup errors and unrelated report failures are documented in the architecture assessment. Voice/browser and external provider tests are not automated here. |

## Highest-priority integration work

1. Return only fresh, server-derived availability options in a structured chat
   response, including approved media and current totals; render those options
   as selectable cards.
2. Add an explicit user-controlled automatic speech response preference while
   retaining manual playback and text fallback.
3. Configure and verify SMS OTP and Razorpay in provider test environments;
   continue keeping booking-management authorization separate from booking
   confirmation OTP.
4. Validate the existing test baseline independently of `.env` mode and fix the
   reporting defect in its own scoped task.
