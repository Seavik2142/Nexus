<?php

namespace App\Http\Middleware;

use App\Models\UserSession;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateApiSession
{
    public function handle(Request $request, Closure $next): Response
    {
        $plainToken = $this->extractToken($request);

        if ($plainToken === null || $plainToken === '') {
            return $this->unauthorized('Authentication required.', 'unauthenticated');
        }

        if (! str_starts_with($plainToken, 'nxs_') || strlen($plainToken) < 20) {
            return $this->unauthorized('Invalid session token.', 'invalid_session');
        }

        $session = UserSession::query()
            ->with('user')
            ->where('token_hash', UserSession::hashToken($plainToken))
            ->first();

        if ($session === null || $session->user === null) {
            return $this->unauthorized('Invalid session token.', 'invalid_session');
        }

        if ($session->isRevoked()) {
            return $this->unauthorized('Session has been revoked.', 'session_revoked');
        }

        if ($session->isExpired()) {
            return $this->unauthorized('Session has expired.', 'session_expired');
        }

        $session->forceFill(['last_used_at' => now()])->save();

        $request->attributes->set('auth_session', $session);
        $request->setUserResolver(static fn () => $session->user);

        return $next($request);
    }

    private function extractToken(Request $request): ?string
    {
        $bearer = $request->bearerToken();
        if ($bearer !== null && $bearer !== '') {
            return $bearer;
        }

        $cookieToken = $request->cookies->get(UserSession::COOKIE_NAME);

        return is_string($cookieToken) && $cookieToken !== '' ? $cookieToken : null;
    }

    private function unauthorized(string $message, string $code): JsonResponse
    {
        return response()
            ->json([
                'message' => $message,
                'code' => $code,
            ], Response::HTTP_UNAUTHORIZED)
            ->header('WWW-Authenticate', 'Bearer')
            ->withCookie(Cookie::forget(UserSession::COOKIE_NAME));
    }
}
