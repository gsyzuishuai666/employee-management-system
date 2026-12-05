"""Password hashing and a small, dependency-free HS256 JWT implementation."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Any

from .config import SECRET_KEY, TOKEN_EXPIRE_SECONDS

_PASSWORD_ITERATIONS = 310_000
_JWT_HEADER = {"alg": "HS256", "typ": "JWT"}
_JWT_ISSUER = "employee-management-system"


class TokenError(Exception):
    """Raised when a token is missing a valid signature or has expired."""


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + padding)


def hash_password(password: str, salt: bytes | None = None) -> tuple[str, str]:
    """Return ``(salt_hex, hash_hex)`` using PBKDF2-HMAC-SHA256."""
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, _PASSWORD_ITERATIONS
    )
    return salt.hex(), digest.hex()


def verify_password(password: str, salt_hex: str, expected_hash: str) -> bool:
    try:
        salt = bytes.fromhex(salt_hex)
    except ValueError:
        return False
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, _PASSWORD_ITERATIONS
    )
    return hmac.compare_digest(digest.hex(), expected_hash)


def create_access_token(username: str) -> str:
    now = int(time.time())
    payload = {
        "sub": username,
        "iss": _JWT_ISSUER,
        "iat": now,
        "exp": now + TOKEN_EXPIRE_SECONDS,
        "jti": secrets.token_hex(8),
    }
    header_part = _b64url_encode(
        json.dumps(_JWT_HEADER, separators=(",", ":")).encode("utf-8")
    )
    payload_part = _b64url_encode(
        json.dumps(payload, separators=(",", ":")).encode("utf-8")
    )
    signing_input = f"{header_part}.{payload_part}".encode("ascii")
    signature = hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256)
    return f"{header_part}.{payload_part}.{_b64url_encode(signature.digest())}"


def decode_access_token(token: str) -> dict[str, Any]:
    if not token:
        raise TokenError("请先登录")
    try:
        header_part, payload_part, signature_part = token.split(".")
    except ValueError as exc:
        raise TokenError("登录凭证无效") from exc

    try:
        signing_input = f"{header_part}.{payload_part}".encode("ascii")
    except UnicodeEncodeError as exc:
        raise TokenError("登录凭证无效") from exc
    expected = hmac.new(
        SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256
    ).digest()
    try:
        supplied = _b64url_decode(signature_part)
    except (ValueError, TypeError) as exc:
        raise TokenError("登录凭证无效") from exc
    if not hmac.compare_digest(expected, supplied):
        raise TokenError("登录凭证无效")

    try:
        header = json.loads(_b64url_decode(header_part))
        payload = json.loads(_b64url_decode(payload_part))
    except (ValueError, TypeError, json.JSONDecodeError) as exc:
        raise TokenError("登录凭证无效") from exc

    if header.get("alg") != "HS256" or header.get("typ") != "JWT":
        raise TokenError("登录凭证无效")
    if payload.get("iss") != _JWT_ISSUER or not isinstance(payload.get("sub"), str):
        raise TokenError("登录凭证无效")
    exp = payload.get("exp")
    if not isinstance(exp, int) or exp <= int(time.time()):
        raise TokenError("登录状态已过期，请重新登录")

    return payload
