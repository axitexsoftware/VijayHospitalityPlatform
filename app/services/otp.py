"""Short-lived guest phone verification for VIRA conversations."""
import hashlib
import hmac
import re
import secrets
from datetime import timedelta

import requests
from flask import current_app

from ..db import tx
from ..util import now, now_s, norm_phone


class OtpError(Exception):
    pass


class OtpNotConfigured(OtpError):
    pass


class OtpRateLimited(OtpError):
    pass


class OtpDeliveryError(OtpError):
    pass


class OtpLocked(OtpError):
    pass


def configured():
    return bool(current_app.config['SMS_WEBHOOK_URL'])


def has_pending(db, conversation_token, phone=None):
    args = [conversation_token, now_s()]
    sql = """SELECT 1 FROM guest_otp_challenges
        WHERE conversation_token=? AND status='sent' AND expires_at>?"""
    if phone:
        normalized = norm_phone(phone)
        if not normalized:
            return False
        sql += ' AND phone=?'
        args.append(normalized)
    return db.execute(sql + ' ORDER BY created_at DESC LIMIT 1', args).fetchone() is not None


def is_verified(db, conversation_token, phone):
    normalized = norm_phone(phone)
    if not normalized:
        return False
    return db.execute("""SELECT 1 FROM guest_otp_challenges
        WHERE conversation_token=? AND phone=? AND status='verified'
        AND consumed_at IS NULL AND expires_at>? ORDER BY created_at DESC LIMIT 1""",
        (conversation_token, normalized, now_s())).fetchone() is not None


def _digest(challenge_id, code):
    key = current_app.config['SECRET_KEY'].encode()
    value = f'{challenge_id}:{code}'.encode()
    return hmac.new(key, value, hashlib.sha256).hexdigest()


def request_code(db, conversation_token, phone):
    if not configured():
        raise OtpNotConfigured('SMS verification is not configured.')
    normalized = norm_phone(phone)
    if not normalized or not conversation_token:
        raise OtpError('A valid mobile number is required.')

    moment = now()
    created = moment.strftime('%Y-%m-%d %H:%M:%S')
    expires = (moment + timedelta(minutes=5)).strftime('%Y-%m-%d %H:%M:%S')
    cutoff = (moment - timedelta(minutes=10)).strftime('%Y-%m-%d %H:%M:%S')
    challenge_id = secrets.token_urlsafe(18)
    code = f'{secrets.randbelow(1_000_000):06d}'
    with tx(db):
        recent = db.execute("""SELECT created_at FROM guest_otp_challenges
            WHERE phone=? AND created_at>=? ORDER BY created_at DESC""",
            (normalized, cutoff)).fetchall()
        if len(recent) >= 3:
            raise OtpRateLimited('Too many verification codes were requested. Try again later.')
        if recent:
            last_sent = moment - timedelta(seconds=60)
            if recent[0]['created_at'] > last_sent.strftime('%Y-%m-%d %H:%M:%S'):
                raise OtpRateLimited('Please wait before requesting another verification code.')
        db.execute("""UPDATE guest_otp_challenges SET status='expired'
            WHERE conversation_token=? AND phone=? AND status IN('sent','verified')""",
            (conversation_token, normalized))
        db.execute("""INSERT INTO guest_otp_challenges
            (id,conversation_token,phone,code_hash,status,attempts,created_at,expires_at)
            VALUES(?,?,?,?, 'sending',0,?,?)""",
            (challenge_id, conversation_token, normalized, _digest(challenge_id, code), created, expires))

    cfg = current_app.config
    try:
        response = requests.post(
            cfg['SMS_WEBHOOK_URL'],
            headers={'Authorization': 'Bearer ' + cfg['SMS_WEBHOOK_TOKEN']},
            json={'to': '91' + normalized, 'message': f'Your VIRA verification code is {code}. It expires in 5 minutes.'},
            timeout=15,
        )
    except requests.RequestException as exc:
        with tx(db):
            db.execute("UPDATE guest_otp_challenges SET status='failed' WHERE id=?", (challenge_id,))
        raise OtpDeliveryError('The verification message could not be sent.') from exc
    if not response.ok:
        with tx(db):
            db.execute("UPDATE guest_otp_challenges SET status='failed' WHERE id=?", (challenge_id,))
        raise OtpDeliveryError('The verification message could not be sent.')
    with tx(db):
        db.execute("UPDATE guest_otp_challenges SET status='sent' WHERE id=?", (challenge_id,))
    return True


def verify_code(db, conversation_token, phone, code):
    normalized = norm_phone(phone)
    if not normalized or not re.fullmatch(r'\d{6}', (code or '').strip()):
        return False
    moment = now_s()
    locked = False
    with tx(db):
        row = db.execute("""SELECT * FROM guest_otp_challenges
            WHERE conversation_token=? AND phone=? AND status='sent'
            ORDER BY created_at DESC LIMIT 1""",
            (conversation_token, normalized)).fetchone()
        if not row:
            return False
        if row['expires_at'] <= moment:
            db.execute("UPDATE guest_otp_challenges SET status='expired' WHERE id=?", (row['id'],))
            return False
        attempts = row['attempts'] + 1
        expected = _digest(row['id'], code.strip())
        if hmac.compare_digest(expected, row['code_hash']):
            db.execute("""UPDATE guest_otp_challenges SET status='verified',
                attempts=?,verified_at=? WHERE id=?""", (attempts, moment, row['id']))
            return True
        status = 'locked' if attempts >= 5 else 'sent'
        db.execute("UPDATE guest_otp_challenges SET status=?,attempts=? WHERE id=?",
                   (status, attempts, row['id']))
        locked = status == 'locked'
    if locked:
        raise OtpLocked('Too many incorrect verification attempts. Request a new code later.')
    return False


def consume(db, conversation_token, phone):
    normalized = norm_phone(phone)
    if not normalized:
        return False
    with tx(db):
        result = db.execute("""UPDATE guest_otp_challenges SET status='consumed',consumed_at=?
            WHERE id=(SELECT id FROM guest_otp_challenges
                WHERE conversation_token=? AND phone=? AND status='verified'
                AND consumed_at IS NULL AND expires_at>? ORDER BY created_at DESC LIMIT 1)""",
            (now_s(), conversation_token, normalized, now_s()))
    return result.rowcount == 1
