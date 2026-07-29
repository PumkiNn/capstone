import re
import secrets
import time
from functools import wraps

from flask import jsonify, request, session

CSRF_SESSION_KEY = "csrf_token"
WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
MAX_JSON_BYTES = 16 * 1024
RATE_BUCKETS = {}


def get_client_ip():
    forwarded_for = request.headers.get("X-Forwarded-For", "")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    return request.remote_addr or "unknown"


def sanitize_text(value, max_length=255):
    cleaned = re.sub(r"[<>'\"`{}$\\]", "", str(value or "")).strip()
    return cleaned[:max_length]


def valid_email(value):
    return bool(re.fullmatch(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", value or ""))


def validate_password(password):
    checks = [
        len(password) >= 8,
        bool(re.search(r"[A-Z]", password)),
        bool(re.search(r"[a-z]", password)),
        bool(re.search(r"\d", password)),
        bool(re.search(r"[^A-Za-z0-9]", password)),
    ]
    return all(checks)


def password_message():
    return "Password must be at least 8 characters and include uppercase, lowercase, number, and symbol."


def issue_csrf_token():
    token = session.get(CSRF_SESSION_KEY)
    if not token:
        token = secrets.token_urlsafe(32)
        session[CSRF_SESSION_KEY] = token
    return token


def validate_csrf():
    if request.method not in WRITE_METHODS or not request.path.startswith("/api/"):
        return None
    if request.path == "/api/security/csrf-token":
        return None
    expected = session.get(CSRF_SESSION_KEY)
    supplied = request.headers.get("X-CSRF-Token", "")
    if not expected or not secrets.compare_digest(expected, supplied):
        return jsonify({
            "status": "error",
            "message": "Security token verification failed. Please try again.",
            "csrf_token": issue_csrf_token()
        }), 403
    return None


def validate_json_request():
    if request.method not in WRITE_METHODS or not request.path.startswith("/api/"):
        return None
    if request.content_length and request.content_length > MAX_JSON_BYTES:
        return jsonify({"status": "error", "message": "Request is too large."}), 413
    if request.path == "/api/auth/logout":
        return None
    if not request.is_json:
        return jsonify({"status": "error", "message": "JSON request body is required."}), 415
    return None


def rate_limit(key, limit=60, window_seconds=60):
    now = time.time()
    bucket = RATE_BUCKETS.setdefault(key, [])
    bucket[:] = [timestamp for timestamp in bucket if now - timestamp < window_seconds]
    if len(bucket) >= limit:
        return jsonify({"status": "error", "message": "Too many requests. Please wait and try again."}), 429
    bucket.append(now)
    return None


def api_rate_limit():
    if not request.path.startswith("/api/"):
        return None
    return rate_limit(f"api:{get_client_ip()}:{request.endpoint}", 120, 60)


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({"status": "error", "message": "Login is required."}), 401
        return view(*args, **kwargs)
    return wrapped


def role_required(*roles):
    def decorator(view):
        @wraps(view)
        def wrapped(*args, **kwargs):
            if "user_id" not in session:
                return jsonify({"status": "error", "message": "Login is required."}), 401
            if session.get("role") not in roles:
                return jsonify({"status": "error", "message": "You do not have permission to access this area."}), 403
            return view(*args, **kwargs)
        return wrapped
    return decorator


def secure_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    if request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    elif request.path.startswith("/assets/") or request.path == "/favicon.ico":
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
    else:
        response.headers["Cache-Control"] = "no-cache"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
        "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
        "font-src 'self' https://cdn.jsdelivr.net data:; "
        "img-src 'self' data: blob: https://images.unsplash.com https://drive.google.com https://*.googleusercontent.com; "
        "mask-src 'self'; "
        "connect-src 'self'; "
        "frame-ancestors 'none'; "
        "base-uri 'self'; "
        "form-action 'self'"
    )
    return response
