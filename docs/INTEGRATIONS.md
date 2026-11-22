# Integration guides
## AI receptionist
1. An OpenAI-compatible API key is optional for room availability and guided room reservations. To enable provider-backed general questions, set `LLM_API_KEY`, `LLM_MODEL` and (if not OpenAI) `LLM_BASE_URL` in `.env`; restart.
2. Select Auto, English, or Hindi for replies. Auto follows the guest's latest message; English/Hindi force that reply language. Conversation history is restored only for the current browser session and is used to continue the exchange. Enable **Auto speak** to have VIRA speak replies. Speech input uses `SpeechRecognition` or `webkitSpeechRecognition`; playback uses the browser's speech-synthesis API. Set `VIRA_VOICE_ENABLED=0` to disable speech input, `VIRA_TTS_ENABLED=0` to disable spoken responses, and `VIRA_SPEECH_LANG` to choose the default voice-recognition locale. Speech input requires browser support and HTTPS (localhost is allowed); the widget keeps text chat available and explains unavailable voice features. Auto recognition follows the latest user language when it can identify it; choose English or Hindi explicitly when the browser's locale does not match the speaker. Browser autoplay or voice availability may restrict speech, but replies remain readable.
3. Configure `SMTP_HOST`, `SMTP_FROM`, and optionally `SMTP_USER`/`SMTP_PASSWORD` for email, and `WHATSAPP_TOKEN` plus `WHATSAPP_PHONE_ID` for WhatsApp. Booking notification attempts and skipped/failed providers are recorded under Admin > Notifications.
4. Test in the chat widget: provide stay details, select an available room, confirm the summary, and check Admin > Bookings (source "ai") and Admin > AI conversations. VIRA uses the existing availability and reservation services; confirmed AI reservations use Pay at Hotel, with online balance payment available from the booking page when Razorpay is configured.
Safety rules enforced in code (not only in the prompt): bookings require a fresh backend availability search in the same chat and explicit confirmation as the guest's latest message. When `SMS_WEBHOOK_URL` is configured, VIRA also requires a short-lived SMS OTP for the guest phone before reservation confirmation; when it is unset, phone OTP is skipped. Codes are hashed at rest and redacted from stored chat messages. Conversations are stored (privacy policy mentions this). Never commit `.env` or paste secrets into chat.
## Razorpay
1. Dashboard > Settings > API Keys: use **Test mode** keys first. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
2. Webhooks: add `https://YOURDOMAIN/api/payments/webhook`, events `payment.captured` and `payment.failed`, set a secret and put it in `RAZORPAY_WEBHOOK_SECRET`.
3. Book a room choosing "Pay online", or use the secure booking page to pay the outstanding balance on a confirmed Pay at Hotel booking. A booking is marked paid only after the server verifies the signature (or the signed webhook). Test card details are in Razorpay's docs.
4. Refunds: Admin > booking > Payments > Refund (calls the Razorpay refund API for online payments).
5. Go live: swap to live keys and rerun a small real payment.
## Email (SMTP)
Set `SMTP_HOST`, `SMTP_PORT` (587 STARTTLS), `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`. Results appear per booking under Notifications (sent / failed / skipped).
## WhatsApp
Use the WhatsApp Business Cloud API: set `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID`. Messages outside the 24-hour window need approved templates (extend `notify.py` for your template names).
## SMS and VIRA phone OTP
Set `SMS_WEBHOOK_URL` (+ `SMS_WEBHOOK_TOKEN`) to an endpoint of your SMS provider or gateway that accepts JSON `{"to","message"}` and returns a successful HTTP response after accepting delivery. VIRA uses the same endpoint to send a six-digit phone verification code when a guest is booking; codes expire after five minutes, and resend/attempt limits apply. OTP is optional when `SMS_WEBHOOK_URL` is unset. Adapt the SMS integration if your provider needs a different format. In India DLT template registration is required.
## Reminders
Cron daily: `0 9 * * * cd /path && .venv/bin/python scripts/send_reminders.py`
