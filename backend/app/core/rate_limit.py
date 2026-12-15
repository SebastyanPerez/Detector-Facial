import threading
import time
from collections import deque
from typing import Callable, Deque, Dict, Tuple
from fastapi import HTTPException, Request, status


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter with automatic stale-key eviction."""

    def __init__(self, max_tracked_keys: int = 10_000) -> None:
        self._lock = threading.Lock()
        self._hits: Dict[Tuple[str, str], Deque[float]] = {}
        self._max_tracked_keys = max_tracked_keys

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()

    @staticmethod
    def _extract_client_ip(request: Request) -> str:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            first_ip = forwarded.split(",", 1)[0].strip()
            if first_ip:
                return first_ip
        if request.client and request.client.host:
            return request.client.host
        return "unknown"

    def check(self, request: Request, scope: str, max_requests: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        client_ip = self._extract_client_ip(request)
        bucket_key = (scope, client_ip)

        with self._lock:
            if len(self._hits) > self._max_tracked_keys:
                stale_keys = [
                    k for k, dq in self._hits.items() if not dq or dq[-1] <= cutoff
                ]
                for k in stale_keys:
                    self._hits.pop(k, None)

            bucket = self._hits.get(bucket_key)
            if bucket is None:
                bucket = deque()
                self._hits[bucket_key] = bucket

            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - bucket[0])) + 1)
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please try again later.",
                    headers={"Retry-After": str(retry_after)},
                )

            bucket.append(now)


rate_limiter = SlidingWindowRateLimiter()


def rate_limit(max_requests: int, window_seconds: int, scope: str) -> Callable[[Request], None]:
    """FastAPI dependency enforcing `max_requests` per `window_seconds` per client IP."""

    def _dependency(request: Request) -> None:
        rate_limiter.check(
            request=request,
            scope=scope,
            max_requests=max_requests,
            window_seconds=window_seconds,
        )

    return _dependency
