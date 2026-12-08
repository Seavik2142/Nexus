<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Http\Resources\UserSessionResource;
use App\Http\Resources\WorkspaceResource;
use App\Models\User;
use App\Models\UserSession;
use App\Services\InboxNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpFoundation\Cookie as SymfonyCookie;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'session_name' => ['sometimes', 'nullable', 'string', 'max:120'],
        ]);

        $user = User::query()->create([
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'password' => $validated['password'],
        ]);

        app(InboxNotificationService::class)->seedWelcomeForNewUser($user);

        $issued = UserSession::issueFor(
            user: $user,
            name: (string) ($validated['session_name'] ?? 'web'),
            ipAddress: $request->ip(),
            userAgent: $request->userAgent(),
        );

        $request->attributes->set('auth_session', $issued['session']);

        return response()
            ->json([
                'data' => [
                    'user' => (new UserResource($user))->resolve(),
                    'token' => $issued['plain_token'],
                    'session' => (new UserSessionResource($issued['session']))->toArray($request),
                ],
            ], Response::HTTP_CREATED)
            ->withCookie($this->makeSessionCookie($issued['plain_token']));
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'session_name' => ['sometimes', 'nullable', 'string', 'max:120'],
        ]);

        $email = strtolower(trim($validated['email']));
        $user = User::query()->where('email', $email)->first();

        if ($user === null || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'Invalid email or password.',
                'code' => 'invalid_credentials',
            ], Response::HTTP_UNAUTHORIZED);
        }

        $issued = UserSession::issueFor(
            user: $user,
            name: (string) ($validated['session_name'] ?? 'web'),
            ipAddress: $request->ip(),
            userAgent: $request->userAgent(),
        );

        $request->attributes->set('auth_session', $issued['session']);

        return response()
            ->json([
                'data' => [
                    'user' => (new UserResource($user))->resolve(),
                    'token' => $issued['plain_token'],
                    'session' => (new UserSessionResource($issued['session']))->toArray($request),
                ],
            ])
            ->withCookie($this->makeSessionCookie($issued['plain_token']));
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        /** @var UserSession $session */
        $session = $request->attributes->get('auth_session');

        $workspaces = $user->workspaces()
            ->withCount(['memberships', 'issues'])
            ->orderBy('workspaces.name')
            ->get();

        return response()->json([
            'data' => [
                'user' => (new UserResource($user))->resolve(),
                'session' => (new UserSessionResource($session))->toArray($request),
                'workspaces' => WorkspaceResource::collection($workspaces)->toArray($request),
            ],
        ]);
    }

    public function refresh(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        /** @var UserSession $currentSession */
        $currentSession = $request->attributes->get('auth_session');

        $sessionName = $currentSession->name;
        $currentSession->revoke();

        $issued = UserSession::issueFor(
            user: $user,
            name: $sessionName,
            ipAddress: $request->ip(),
            userAgent: $request->userAgent(),
        );

        $request->attributes->set('auth_session', $issued['session']);

        return response()
            ->json([
                'data' => [
                    'user' => (new UserResource($user))->resolve(),
                    'token' => $issued['plain_token'],
                    'session' => (new UserSessionResource($issued['session']))->toArray($request),
                ],
            ])
            ->withCookie($this->makeSessionCookie($issued['plain_token']));
    }

    public function logout(Request $request): Response
    {
        /** @var UserSession $session */
        $session = $request->attributes->get('auth_session');
        $session->revoke();

        return response()
            ->noContent()
            ->withCookie(Cookie::forget(UserSession::COOKIE_NAME));
    }

    public function logoutAll(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $revokedCount = UserSession::query()
            ->where('user_id', $user->id)
            ->whereNull('revoked_at')
            ->update(['revoked_at' => now()]);

        return response()
            ->json([
                'data' => [
                    'revoked_count' => $revokedCount,
                ],
            ])
            ->withCookie(Cookie::forget(UserSession::COOKIE_NAME));
    }

    public function sessions(Request $request): AnonymousResourceCollection
    {
        /** @var User $user */
        $user = $request->user();

        $query = UserSession::query()
            ->where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if (! $request->boolean('include_revoked')) {
            $query->active();
        }

        return UserSessionResource::collection($query->get());
    }

    public function revokeSession(Request $request, UserSession $session): Response
    {
        /** @var User $user */
        $user = $request->user();
        /** @var UserSession $currentSession */
        $currentSession = $request->attributes->get('auth_session');

        abort_unless($session->user_id === $user->id, Response::HTTP_NOT_FOUND);

        $session->revoke();

        $response = response()->noContent();
        if ($session->id === $currentSession->id) {
            $response->withCookie(Cookie::forget(UserSession::COOKIE_NAME));
        }

        return $response;
    }

    private function makeSessionCookie(string $plainToken): SymfonyCookie
    {
        return cookie(
            name: UserSession::COOKIE_NAME,
            value: $plainToken,
            minutes: UserSession::DEFAULT_TTL_HOURS * 60,
            path: '/',
            domain: null,
            secure: app()->isProduction(),
            httpOnly: true,
            raw: false,
            sameSite: 'lax',
        );
    }
}
