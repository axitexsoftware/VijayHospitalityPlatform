CREATE TABLE IF NOT EXISTS guest_otp_challenges(
 id TEXT PRIMARY KEY,
 conversation_token TEXT NOT NULL,
 phone TEXT NOT NULL,
 code_hash TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN('sending','sent','verified','consumed','failed','expired','locked')),
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),
 created_at TEXT NOT NULL,
 expires_at TEXT NOT NULL,
 verified_at TEXT,
 consumed_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_guest_otp_conversation_phone
 ON guest_otp_challenges(conversation_token,phone,created_at);
CREATE INDEX IF NOT EXISTS ix_guest_otp_phone_created
 ON guest_otp_challenges(phone,created_at);
