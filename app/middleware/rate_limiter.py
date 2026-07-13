import time
import threading
from functools import wraps
from collections import defaultdict
from flask import request, jsonify


class RateLimiter:
    """Simple in-memory rate limiter using sliding window."""

    def __init__(self):
        self.requests = defaultdict(list)
        self.lock = threading.Lock()

    def is_rate_limited(self, key: str, max_requests: int, window_seconds: int) -> bool:
        """Check if a request should be rate limited."""
        now = time.time()
        cutoff = now - window_seconds

        with self.lock:
            self.requests[key] = [t for t in self.requests[key] if t > cutoff]

            if len(self.requests[key]) >= max_requests:
                return True

            self.requests[key].append(now)
            return False

    def get_remaining(self, key: str, max_requests: int, window_seconds: int) -> int:
        """Get remaining requests in current window."""
        now = time.time()
        cutoff = now - window_seconds

        with self.lock:
            self.requests[key] = [t for t in self.requests[key] if t > cutoff]
            return max(0, max_requests - len(self.requests[key]))


rate_limiter = RateLimiter()


def rate_limit(max_requests: int = 100, window_seconds: int = 60):
    """Rate limiting decorator. Default: 100 requests per minute."""
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            key = f"{request.remote_addr}:{request.endpoint}"

            if rate_limiter.is_rate_limited(key, max_requests, window_seconds):
                remaining = rate_limiter.get_remaining(key, max_requests, window_seconds)
                return jsonify({
                    'status': 'error',
                    'message': 'Rate limit exceeded. Please try again later.',
                    'retry_after': window_seconds,
                    'remaining': remaining
                }), 429

            return f(*args, **kwargs)
        return decorated
    return decorator


def rate_limit_auth(max_requests: int = 10, window_seconds: int = 900):
    """Strict rate limiting for auth endpoints. Default: 10 requests per 15 minutes."""
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            key = f"auth:{request.remote_addr}:{request.endpoint}"

            if rate_limiter.is_rate_limited(key, max_requests, window_seconds):
                return jsonify({
                    'status': 'error',
                    'message': 'Too many authentication attempts. Please try again in 15 minutes.',
                    'retry_after': window_seconds
                }), 429

            return f(*args, **kwargs)
        return decorated
    return decorator


def setup_rate_limiter(app):
    """Setup rate limiter with the Flask app."""
    pass
