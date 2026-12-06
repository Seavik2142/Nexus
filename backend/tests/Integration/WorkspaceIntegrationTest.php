<?php

namespace Tests\Integration;

use App\Enums\IssuePriority;
use App\Enums\IssueStatus;
use App\Enums\WorkspaceRole;
use App\Models\User;
use App\Models\UserSession;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkspaceIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_create_list_inspect_update_and_delete_workspace(): void
    {
        $owner = User::factory()->create(['name' => 'Mao Seavik']);
        $token = UserSession::issueFor($owner)['plain_token'];

        $created = $this->withToken($token)->postJson('/api/v1/workspaces', [
            'name' => 'Core Platform',
            'description' => 'Backend infrastructure and developer workflows.',
        ]);

        $created
            ->assertCreated()
            ->assertJsonPath('data.name', 'Core Platform')
            ->assertJsonPath('data.slug', 'core-platform')
            ->assertJsonPath('data.role', WorkspaceRole::Owner->value)
            ->assertJsonPath('data.members_count', 1);

        $workspaceId = (int) $created->json('data.id');

        $this->withToken($token)
            ->getJson('/api/v1/workspaces')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.slug', 'core-platform');

        // Resolves cleanly by both slug and ID.
        $this->withToken($token)
            ->getJson('/api/v1/workspaces/core-platform')
            ->assertOk()
            ->assertJsonPath('data.id', $workspaceId);

        $this->withToken($token)
            ->patchJson("/api/v1/workspaces/{$workspaceId}", [
                'name' => 'Core Platform v2',
                'description' => 'Updated workspace mission.',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Core Platform v2');

        $this->withToken($token)
            ->deleteJson("/api/v1/workspaces/{$workspaceId}")
            ->assertNoContent();

        $this->withToken($token)
            ->getJson("/api/v1/workspaces/{$workspaceId}")
            ->assertNotFound();
    }

    public function test_cross_workspace_isolation_denies_non_members_and_prevents_issue_leakage(): void
    {
        $alice = User::factory()->create(['email' => 'alice@nexus.dev']);
        $bob = User::factory()->create(['email' => 'bob@nexus.dev']);

        $aliceToken = UserSession::issueFor($alice)['plain_token'];
        $bobToken = UserSession::issueFor($bob)['plain_token'];

        $wsA = $this->withToken($aliceToken)
            ->postJson('/api/v1/workspaces', ['name' => 'Alpha Team'])
            ->assertCreated()
            ->json('data.id');

        $wsB = $this->withToken($bobToken)
            ->postJson('/api/v1/workspaces', ['name' => 'Beta Team'])
            ->assertCreated()
            ->json('data.id');

        $issueA = $this->withToken($aliceToken)
            ->postJson("/api/v1/workspaces/{$wsA}/issues", [
                'title' => 'Alpha private roadmap',
                'priority' => IssuePriority::High->value,
            ])
            ->assertCreated()
            ->json('data.id');

        $issueB = $this->withToken($bobToken)
            ->postJson("/api/v1/workspaces/{$wsB}/issues", [
                'title' => 'Beta private roadmap',
            ])
            ->assertCreated()
            ->json('data.id');

        // Bob only sees his own workspace in GET /workspaces.
        $this->withToken($bobToken)
            ->getJson('/api/v1/workspaces')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $wsB);

        // Bob is denied access to Alpha Team endpoints.
        $this->withToken($bobToken)
            ->getJson("/api/v1/workspaces/{$wsA}")
            ->assertForbidden()
            ->assertJsonPath('code', 'workspace_forbidden');

        $this->withToken($bobToken)
            ->getJson("/api/v1/workspaces/{$wsA}/issues")
            ->assertForbidden();

        $this->withToken($bobToken)
            ->postJson("/api/v1/workspaces/{$wsA}/issues", ['title' => 'Unauthorized'])
            ->assertForbidden();

        $this->withToken($bobToken)
            ->getJson("/api/v1/workspaces/{$wsA}/members")
            ->assertForbidden();

        // Even after Bob joins Alpha Team as a member, Beta's issue cannot be accessed under Alpha's URL.
        $this->withToken($aliceToken)
            ->postJson("/api/v1/workspaces/{$wsA}/members", [
                'email' => 'bob@nexus.dev',
                'role' => WorkspaceRole::Member->value,
            ])
            ->assertCreated();

        $this->withToken($bobToken)
            ->getJson("/api/v1/workspaces/{$wsA}/issues/{$issueA}")
            ->assertOk()
            ->assertJsonPath('data.title', 'Alpha private roadmap');

        $this->withToken($bobToken)
            ->getJson("/api/v1/workspaces/{$wsA}/issues/{$issueB}")
            ->assertNotFound();

        $this->withToken($bobToken)
            ->patchJson("/api/v1/workspaces/{$wsA}/issues/{$issueB}", ['title' => 'Cross-tenant edit'])
            ->assertNotFound();
    }

    public function test_workspace_rbac_enforces_owner_admin_member_and_viewer_boundaries(): void
    {
        $owner = User::factory()->create(['email' => 'owner@nexus.dev']);
        $admin = User::factory()->create(['email' => 'admin@nexus.dev']);
        $member = User::factory()->create(['email' => 'member@nexus.dev']);
        $viewer = User::factory()->create(['email' => 'viewer@nexus.dev']);

        $ownerToken = UserSession::issueFor($owner)['plain_token'];
        $adminToken = UserSession::issueFor($admin)['plain_token'];
        $memberToken = UserSession::issueFor($member)['plain_token'];
        $viewerToken = UserSession::issueFor($viewer)['plain_token'];

        $workspace = $this->withToken($ownerToken)
            ->postJson('/api/v1/workspaces', ['name' => 'RBAC Lab'])
            ->assertCreated()
            ->json('data');

        $wsId = (int) $workspace['id'];
        $ownerMemberId = (int) $workspace['members'][0]['id'];

        $adminMemberId = (int) $this->withToken($ownerToken)
            ->postJson("/api/v1/workspaces/{$wsId}/members", [
                'email' => 'admin@nexus.dev',
                'role' => WorkspaceRole::Admin->value,
            ])
            ->assertCreated()
            ->json('data.id');

        $memberRowId = (int) $this->withToken($adminToken)
            ->postJson("/api/v1/workspaces/{$wsId}/members", [
                'email' => 'member@nexus.dev',
                'role' => WorkspaceRole::Member->value,
            ])
            ->assertCreated()
            ->json('data.id');

        $viewerRowId = (int) $this->withToken($adminToken)
            ->postJson("/api/v1/workspaces/{$wsId}/members", [
                'email' => 'viewer@nexus.dev',
                'role' => WorkspaceRole::Viewer->value,
            ])
            ->assertCreated()
            ->json('data.id');

        // Member can create and update issues, but cannot update workspace or invite/remove others.
        $issueId = (int) $this->withToken($memberToken)
            ->postJson("/api/v1/workspaces/{$wsId}/issues", [
                'title' => 'Member authored issue',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->withToken($memberToken)
            ->patchJson("/api/v1/workspaces/{$wsId}/issues/{$issueId}", [
                'status' => IssueStatus::InProgress->value,
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'in_progress');

        $this->withToken($memberToken)
            ->patchJson("/api/v1/workspaces/{$wsId}", ['name' => 'Hijacked'])
            ->assertForbidden();

        $this->withToken($memberToken)
            ->deleteJson("/api/v1/workspaces/{$wsId}/members/{$viewerRowId}")
            ->assertForbidden();

        // Viewer can read workspace & issues, but is denied all write operations.
        $this->withToken($viewerToken)
            ->getJson("/api/v1/workspaces/{$wsId}/issues")
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->withToken($viewerToken)
            ->postJson("/api/v1/workspaces/{$wsId}/issues", ['title' => 'Blocked write'])
            ->assertForbidden()
            ->assertJsonPath('code', 'insufficient_workspace_role');

        $this->withToken($viewerToken)
            ->patchJson("/api/v1/workspaces/{$wsId}/issues/{$issueId}", ['title' => 'Blocked edit'])
            ->assertForbidden();

        $this->withToken($viewerToken)
            ->deleteJson("/api/v1/workspaces/{$wsId}/issues/{$issueId}")
            ->assertForbidden();

        // Admin can update workspace and adjust non-owner roles, but cannot touch owner or delete workspace.
        $this->withToken($adminToken)
            ->patchJson("/api/v1/workspaces/{$wsId}", ['name' => 'RBAC Lab Updated'])
            ->assertOk();

        $this->withToken($adminToken)
            ->patchJson("/api/v1/workspaces/{$wsId}/members/{$viewerRowId}", [
                'role' => WorkspaceRole::Member->value,
            ])
            ->assertOk()
            ->assertJsonPath('data.role', WorkspaceRole::Member->value);

        $this->withToken($adminToken)
            ->patchJson("/api/v1/workspaces/{$wsId}/members/{$memberRowId}", [
                'role' => WorkspaceRole::Owner->value,
            ])
            ->assertForbidden();

        $this->withToken($adminToken)
            ->deleteJson("/api/v1/workspaces/{$wsId}/members/{$ownerMemberId}")
            ->assertForbidden();

        $this->withToken($adminToken)
            ->deleteJson("/api/v1/workspaces/{$wsId}")
            ->assertForbidden();

        // Sole owner cannot demote or remove themselves.
        $this->withToken($ownerToken)
            ->patchJson("/api/v1/workspaces/{$wsId}/members/{$ownerMemberId}", [
                'role' => WorkspaceRole::Admin->value,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['role']);

        $this->withToken($ownerToken)
            ->deleteJson("/api/v1/workspaces/{$wsId}/members/{$ownerMemberId}")
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['member']);

        // Member can voluntarily leave workspace; afterwards they are forbidden.
        $this->withToken($memberToken)
            ->deleteJson("/api/v1/workspaces/{$wsId}/members/{$memberRowId}")
            ->assertNoContent();

        $this->withToken($memberToken)
            ->getJson("/api/v1/workspaces/{$wsId}")
            ->assertForbidden();

        // Owner can remove admin and delete workspace.
        $this->withToken($ownerToken)
            ->deleteJson("/api/v1/workspaces/{$wsId}/members/{$adminMemberId}")
            ->assertNoContent();

        $this->withToken($ownerToken)
            ->deleteJson("/api/v1/workspaces/{$wsId}")
            ->assertNoContent();
    }

    public function test_revoked_and_expired_sessions_are_denied_all_workspace_operations(): void
    {
        $owner = User::factory()->create(['email' => 'revoked-test@nexus.dev']);
        $sessionA = UserSession::issueFor($owner, 'primary-browser');
        $sessionB = UserSession::issueFor($owner, 'expiring-cli');

        $wsId = (int) $this->withToken($sessionA['plain_token'])
            ->postJson('/api/v1/workspaces', ['name' => 'Security Verification'])
            ->assertCreated()
            ->json('data.id');

        $issueId = (int) $this->withToken($sessionA['plain_token'])
            ->postJson("/api/v1/workspaces/{$wsId}/issues", ['title' => 'Initial task'])
            ->assertCreated()
            ->json('data.id');

        // Revoke session A via logout.
        $this->withToken($sessionA['plain_token'])
            ->postJson('/api/v1/auth/logout')
            ->assertNoContent();

        // Every workspace and workspace-issue operation must be denied with 401 session_revoked.
        $this->withToken($sessionA['plain_token'])
            ->getJson('/api/v1/workspaces')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        $this->withToken($sessionA['plain_token'])
            ->postJson('/api/v1/workspaces', ['name' => 'Should Fail'])
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        $this->withToken($sessionA['plain_token'])
            ->getJson("/api/v1/workspaces/{$wsId}")
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        $this->withToken($sessionA['plain_token'])
            ->patchJson("/api/v1/workspaces/{$wsId}", ['name' => 'Tampered'])
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        $this->withToken($sessionA['plain_token'])
            ->getJson("/api/v1/workspaces/{$wsId}/members")
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        $this->withToken($sessionA['plain_token'])
            ->getJson("/api/v1/workspaces/{$wsId}/issues")
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        $this->withToken($sessionA['plain_token'])
            ->patchJson("/api/v1/workspaces/{$wsId}/issues/{$issueId}", ['title' => 'Revoked edit'])
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        $this->withToken($sessionA['plain_token'])
            ->deleteJson("/api/v1/workspaces/{$wsId}")
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');

        // Expire session B and confirm denial with 401 session_expired.
        $sessionB['session']->forceFill(['expires_at' => now()->subSeconds(5)])->save();

        $this->withToken($sessionB['plain_token'])
            ->getJson("/api/v1/workspaces/{$wsId}/issues")
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_expired');
    }

    public function test_cookie_session_authenticates_workspace_flows_and_is_denied_after_revocation(): void
    {
        $user = User::factory()->create([
            'email' => 'cookie-user@nexus.dev',
            'password' => 'cookie-secret-99',
        ]);

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'cookie-user@nexus.dev',
            'password' => 'cookie-secret-99',
        ])->assertOk();

        $token = (string) $login->json('data.token');

        $wsId = (int) $this->withCredentials()
            ->withUnencryptedCookie(UserSession::COOKIE_NAME, $token)
            ->postJson('/api/v1/workspaces', ['name' => 'Cookie Workspace'])
            ->assertCreated()
            ->json('data.id');

        $this->withCredentials()
            ->withUnencryptedCookie(UserSession::COOKIE_NAME, $token)
            ->getJson("/api/v1/workspaces/{$wsId}")
            ->assertOk()
            ->assertJsonPath('data.name', 'Cookie Workspace');

        $this->withCredentials()
            ->withUnencryptedCookie(UserSession::COOKIE_NAME, $token)
            ->postJson('/api/v1/auth/logout')
            ->assertNoContent();

        $this->withCredentials()
            ->withUnencryptedCookie(UserSession::COOKIE_NAME, $token)
            ->getJson("/api/v1/workspaces/{$wsId}")
            ->assertUnauthorized()
            ->assertJsonPath('code', 'session_revoked');
    }
}
