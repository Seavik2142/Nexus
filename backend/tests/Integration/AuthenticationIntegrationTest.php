<?php

namespace Tests\Integration;

use App\Models\User;
use App\Models\UserSession;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthenticationIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_creates_user_active_session_cookie_and_validates_input(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Ada Lovelace',
            'email' => 'Ada@Nexus.dev',
            'password' => 'strong-pass-123',
            'password_confirmation' => 'strong-pass-123',
            'session_name' => 'macbook-pro',
        ]);

        $response
            ->assertCreated()
            ->assertCookie(UserSession::COOKIE_NAME)
            ->assertJsonPath('data.user.name', 'Ada Lovelace')
            ->assertJsonPath('data.user.email', 'ada@nexus.dev')
            ->assertJsonPath('data.session.name', 'macbook-pro')
            ->assertJsonPath('data.session.is_current', true)
            ->assertJsonPath('data.session.is_active', true);

        $token = (string) $response->json('data.token');
        $this->assertStringStartsWith('nxs_', $token);

        $user = User::query()->where('email', 'ada@nexus.dev')->firstOrFail();
        $this->assertTrue(Hash::check('strong-pass-123', $user->password));
        $this->assertDatabaseHas('user_sessions', [
            'user_id' => $user->id,
            'token_hash' => UserSession::hashToken($token),
            'revoked_at' => null,
        ]);

        // Duplicate email and weak password are rejected.
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Duplicate',
            'email' => 'ada@nexus.dev',
            'password' => 'short',
            'password_confirmation' => 'mismatch',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_login_issues_token_and_cookie_and_denies_invalid_credentials(): void
    {
        User::factory()->create([
            'name' => 'Grace Hopper',
            'email' => 'grace@nexus.dev',
            'password' => 'compiler-secret-42',
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'grace@nexus.dev',
            'password' => 'wrong-password',
        ])
            ->assertUnauthorized()
            ->assertJsonPath('code', 'invalid_credentials');

        $this->postJson('/api/v1/auth/login', [
            'email' => 'nonexistent@nexus.dev',
            'password' => 'compiler-secret-42',
        ])
            ->assertUnauthorized()
            ->assertJsonPath('code', 'invalid_credentials');

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'GRACE@nexus.dev',
            'password' => 'compiler-secret-42',
            'session_name' => 'cli-client',
        ]);

        $login
            ->assertOk()
            ->assertCookie(UserSession::COOKIE_NAME)
            ->assertJsonPath('data.user.email', 'grace@nexus.dev')
            ->assertJsonPath('data.session.name', 'cli-client');

        $token = (string) $login->json('data.token');

        // Bearer authentication succeeds.
        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.email', 'grace@nexus.dev')
            ->assertJsonPath('data.session.is_current', true);

        // Cookie authentication succeeds without any Authorization header.
        $this->flushHeaders()
            ->withCredentials()
            ->withUnencryptedCookie(UserSession::COOKIE_NAME, $token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.email', 'grace@nexus.dev');
    }

    public function test_missing_malformed_unknown_and_tampered_sessions_are_denied(): void
    {
        $user = User::factory()->create();
        $issued = UserSession::issueFor($user, 'desktop');
        $tamperedToken = substr($issued['plain_token'], 0, -4).'ZZZZ';

        // Missing credentials
        $this->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertHeader('WWW-Authenticate', 'Bearer')
            ->assertJsonPath('code', 'unauthenticated');

        $this->getJson('/api/v1/workspaces')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'unauthenticated');

        // Malformed token
        $this->withToken('not-a-valid-token')
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'invalid_session');

        // Unknown token matching format
        $this->withToken('nxs_'.str_repeat('a', 48))
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'invalid_session');

        // Tampered token
        $this->withToken($tamperedToken)
            ->getJson('/api/v1/workspaces')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'invalid_session');

        // Invalid cookie token (without any Authorization header)
        $this->flushHeaders()
            ->withCredentials()
            ->withUnencryptedCookie(UserSession::COOKIE_NAME, 'nxs_'.str_repeat('b', 48))
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'invalid_session');
    }

    public function test_expired_session_is_denied_and_cannot_refresh(): void
    {
        $user = User::factory()->create();
        $issued = UserSession::issueFor($user, 'expiring-device');
        $issued['session']->forceFill(['expires_at' => now()->subMinute()])->save();

        $this->withToken($issued['plain_token'])
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_expired');

        $this->withToken($issued['plain_token'])
            ->postJson('/api/v1/auth/refresh')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_expired');

        $this->withToken($issued['plain_token'])
            ->getJson('/api/v1/workspaces')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_expired');
    }

    public function test_logout_revokes_current_session_while_preserving_other_active_sessions(): void
    {
        $user = User::factory()->create();
        $deviceA = UserSession::issueFor($user, 'laptop');
        $deviceB = UserSession::issueFor($user, 'mobile');

        $this->withToken($deviceA['plain_token'])
            ->postJson('/api/v1/auth/logout')
            ->assertNoContent();

        // Revoked session is denied across auth and workspace endpoints.
        $this->withToken($deviceA['plain_token'])
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        $this->withToken($deviceA['plain_token'])
            ->postJson('/api/v1/auth/refresh')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        $this->withToken($deviceA['plain_token'])
            ->getJson('/api/v1/workspaces')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        // Other device session remains active.
        $this->withToken($deviceB['plain_token'])
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.session.id', $deviceB['session']->id);
    }

    public function test_session_refresh_rotates_token_and_immediately_revokes_previous_token(): void
    {
        $user = User::factory()->create();
        $initial = UserSession::issueFor($user, 'browser');

        $refreshed = $this->withToken($initial['plain_token'])
            ->postJson('/api/v1/auth/refresh');

        $refreshed
            ->assertOk()
            ->assertCookie(UserSession::COOKIE_NAME)
            ->assertJsonPath('data.session.name', 'browser')
            ->assertJsonPath('data.session.is_current', true);

        $rotatedToken = (string) $refreshed->json('data.token');
        $this->assertNotSame($initial['plain_token'], $rotatedToken);

        // Previous token must be rejected immediately.
        $this->withToken($initial['plain_token'])
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        // Rotated token works.
        $this->withToken($rotatedToken)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.id', $user->id);
    }

    public function test_user_can_list_and_revoke_own_sessions_but_cannot_revoke_another_users_session(): void
    {
        $alice = User::factory()->create();
        $bob = User::factory()->create();

        $alicePrimary = UserSession::issueFor($alice, 'alice-mac');
        $aliceTablet = UserSession::issueFor($alice, 'alice-ipad');
        $bobSession = UserSession::issueFor($bob, 'bob-linux');

        $this->withToken($alicePrimary['plain_token'])
            ->getJson('/api/v1/auth/sessions')
            ->assertOk()
            ->assertJsonCount(2, 'data');

        // Alice cannot revoke Bob's session.
        $this->withToken($alicePrimary['plain_token'])
            ->deleteJson("/api/v1/auth/sessions/{$bobSession['session']->id}")
            ->assertNotFound();

        $this->withToken($bobSession['plain_token'])
            ->getJson('/api/v1/auth/me')
            ->assertOk();

        // Alice revokes her iPad session.
        $this->withToken($alicePrimary['plain_token'])
            ->deleteJson("/api/v1/auth/sessions/{$aliceTablet['session']->id}")
            ->assertNoContent();

        $this->withToken($aliceTablet['plain_token'])
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        $this->withToken($alicePrimary['plain_token'])
            ->getJson('/api/v1/auth/sessions')
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_logout_all_revokes_all_sessions_for_current_user_only(): void
    {
        $alice = User::factory()->create();
        $bob = User::factory()->create();

        $s1 = UserSession::issueFor($alice, 'mac');
        $s2 = UserSession::issueFor($alice, 'phone');
        $s3 = UserSession::issueFor($alice, 'cli');
        $bobSession = UserSession::issueFor($bob, 'bob-mac');

        $this->withToken($s1['plain_token'])
            ->postJson('/api/v1/auth/logout-all')
            ->assertOk()
            ->assertJsonPath('data.revoked_count', 3);

        foreach ([$s1, $s2, $s3] as $revoked) {
            $this->withToken($revoked['plain_token'])
                ->getJson('/api/v1/auth/me')
                ->assertUnauthorized()
                ->assertJsonPath('code', 'session_revoked');
        }

        $this->withToken($bobSession['plain_token'])
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.id', $bob->id);
    }
}
