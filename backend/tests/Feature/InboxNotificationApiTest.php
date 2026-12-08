<?php

namespace Tests\Feature;

use App\Enums\IssuePriority;
use App\Enums\IssueStatus;
use App\Models\InboxNotification;
use App\Models\Issue;
use App\Models\User;
use App\Models\UserSession;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InboxNotificationApiTest extends TestCase
{
    use RefreshDatabase;

    private function tokenFor(User $user): string
    {
        $issued = UserSession::issueFor($user, 'test-suite');

        return $issued['plain_token'];
    }

    public function test_inbox_requires_authentication(): void
    {
        $this->getJson('/api/v1/inbox')->assertUnauthorized();
    }

    public function test_mentions_comments_assignments_and_project_activity_populate_inbox(): void
    {
        $elena = User::factory()->create(['name' => 'Elena Vance', 'email' => 'elena@nexus.dev']);
        $mao = User::factory()->create(['name' => 'Mao Seavik', 'email' => 'seavik@nexus.dev']);
        $marcus = User::factory()->create(['name' => 'Marcus Chen', 'email' => 'marcus@nexus.dev']);

        $elenaToken = $this->tokenFor($elena);
        $maoToken = $this->tokenFor($mao);
        $marcusToken = $this->tokenFor($marcus);

        // 1. Elena creates an issue assigned to Mao -> assignment notification for Mao
        $createRes = $this->withToken($elenaToken)->postJson('/api/v1/issues', [
            'title' => 'Ship unified notifications inbox',
            'status' => IssueStatus::Todo->value,
            'priority' => IssuePriority::Medium->value,
            'assignee_id' => $mao->id,
            'reporter_id' => $elena->id,
        ])->assertCreated();

        $issueId = (int) $createRes->json('data.id');
        $issueKey = (string) $createRes->json('data.key');

        // 2. Marcus posts a comment mentioning @Mao -> mention notification for Mao, comment notification for Elena (reporter)
        $this->withToken($marcusToken)->postJson("/api/v1/issues/{$issueId}/comments", [
            'body' => 'Hey @Mao please verify the notification filters before launch.',
            'author_id' => $marcus->id,
        ])->assertCreated();

        // 3. Elena moves the issue to In Review -> activity notification for Mao
        $this->withToken($elenaToken)->patchJson("/api/v1/issues/{$issueId}", [
            'status' => IssueStatus::InReview->value,
        ])->assertOk();

        // 4. Elena posts a regular comment (no mention) -> comment notification for Mao
        $this->withToken($elenaToken)->postJson("/api/v1/issues/{$issueId}/comments", [
            'body' => 'QA checks look solid on staging.',
            'author_id' => $elena->id,
        ])->assertCreated();

        // Inspect Mao's Inbox: should have assignment, mention, activity, and comment
        $inboxRes = $this->withToken($maoToken)->getJson('/api/v1/inbox')->assertOk();
        $inboxRes->assertJsonPath('meta.counts.all', 4);
        $inboxRes->assertJsonPath('meta.counts.unread', 4);
        $inboxRes->assertJsonPath('meta.counts.mention', 1);
        $inboxRes->assertJsonPath('meta.counts.comment', 1);
        $inboxRes->assertJsonPath('meta.counts.assignment', 1);
        $inboxRes->assertJsonPath('meta.counts.activity', 1);

        // Filter by mention
        $this->withToken($maoToken)
            ->getJson('/api/v1/inbox?filter=mention')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.type', 'mention')
            ->assertJsonPath('data.0.title', "mentioned you in {$issueKey}")
            ->assertJsonPath('data.0.is_important', true)
            ->assertJsonPath('data.0.issue.key', $issueKey);

        // Elena (reporter) received Marcus's comment notification
        $this->withToken($elenaToken)
            ->getJson('/api/v1/inbox?filter=comment')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.actor_name', 'Marcus Chen');
    }

    public function test_inbox_read_star_snooze_archive_bulk_actions_and_isolation(): void
    {
        $owner = User::factory()->create(['name' => 'Mao Seavik']);
        $other = User::factory()->create(['name' => 'Elena Vance']);
        $ownerToken = $this->tokenFor($owner);
        $otherToken = $this->tokenFor($other);

        $issue = Issue::query()->create([
            'title' => 'Verify Inbox actions',
            'status' => IssueStatus::Todo->value,
            'priority' => IssuePriority::High->value,
            'assignee_id' => $owner->id,
        ]);

        $n1 = InboxNotification::query()->create([
            'user_id' => $owner->id,
            'actor_id' => $other->id,
            'actor_name' => $other->name,
            'issue_id' => $issue->id,
            'type' => 'mention',
            'title' => "mentioned you in {$issue->key}",
            'body' => '@Mao check this out',
            'is_important' => false,
        ]);

        $n2 = InboxNotification::query()->create([
            'user_id' => $owner->id,
            'actor_id' => $other->id,
            'actor_name' => $other->name,
            'issue_id' => $issue->id,
            'type' => 'comment',
            'title' => "commented on {$issue->key}",
            'body' => 'Second notification',
            'is_important' => false,
        ]);

        // Cross-user isolation: another user cannot modify or delete owner's notification
        $this->withToken($otherToken)
            ->patchJson("/api/v1/inbox/{$n1->id}", ['is_read' => true])
            ->assertForbidden();

        $this->withToken($otherToken)
            ->deleteJson("/api/v1/inbox/{$n1->id}")
            ->assertForbidden();

        // Mark read & star important
        $this->withToken($ownerToken)
            ->patchJson("/api/v1/inbox/{$n1->id}", [
                'is_read' => true,
                'is_important' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.is_read', true)
            ->assertJsonPath('data.is_important', true)
            ->assertJsonPath('meta.counts.unread', 1)
            ->assertJsonPath('meta.counts.important', 1);

        // Snooze n2 for 2 hours -> moves out of active list into snoozed bucket
        $snoozeTarget = now()->addHours(2)->toISOString();
        $this->withToken($ownerToken)
            ->patchJson("/api/v1/inbox/{$n2->id}", [
                'snoozed_until' => $snoozeTarget,
            ])
            ->assertOk()
            ->assertJsonPath('data.is_snoozed', true)
            ->assertJsonPath('meta.counts.all', 1)
            ->assertJsonPath('meta.counts.snoozed', 1);

        $this->withToken($ownerToken)
            ->getJson('/api/v1/inbox?filter=snoozed')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $n2->id);

        // Unsnooze n2
        $this->withToken($ownerToken)
            ->patchJson("/api/v1/inbox/{$n2->id}", ['snoozed_until' => null])
            ->assertOk()
            ->assertJsonPath('data.is_snoozed', false)
            ->assertJsonPath('meta.counts.all', 2)
            ->assertJsonPath('meta.counts.snoozed', 0);

        // Archive all read (should archive n1, keep unread n2 active)
        $this->withToken($ownerToken)
            ->postJson('/api/v1/inbox/archive-read')
            ->assertOk()
            ->assertJsonPath('meta.counts.all', 1)
            ->assertJsonPath('meta.counts.archived', 1);

        // Mark all read -> unread becomes 0
        $this->withToken($ownerToken)
            ->postJson('/api/v1/inbox/mark-all-read')
            ->assertOk()
            ->assertJsonPath('meta.counts.unread', 0);

        // Delete permanently
        $this->withToken($ownerToken)
            ->deleteJson("/api/v1/inbox/{$n2->id}")
            ->assertNoContent();
    }
}
