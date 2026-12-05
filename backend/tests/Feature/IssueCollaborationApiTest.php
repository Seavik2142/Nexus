<?php

namespace Tests\Feature;

use App\Enums\IssuePriority;
use App\Enums\IssueRelationType;
use App\Enums\IssueStatus;
use App\Models\Issue;
use App\Models\Label;
use App\Models\User;
use Database\Seeders\IssueWorkspaceSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class IssueCollaborationApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_can_list_filter_create_update_and_fetch_issue_detail_by_id_or_key(): void
    {
        $user = User::factory()->create(['name' => 'Elena Vance']);
        $label = Label::query()->create(['name' => 'Frontend', 'color' => '#6366f1']);

        $createResponse = $this->postJson('/api/v1/issues', [
            'title' => 'Build issue detail workspace',
            'description' => 'Full collaboration controls with stable states.',
            'status' => IssueStatus::InProgress->value,
            'priority' => IssuePriority::High->value,
            'assignee_id' => $user->id,
            'due_date' => '2026-12-20',
            'estimate' => 5,
            'label_ids' => [$label->id],
        ]);

        $createResponse
            ->assertCreated()
            ->assertJsonPath('data.key', 'NEX-1')
            ->assertJsonPath('data.title', 'Build issue detail workspace')
            ->assertJsonPath('data.status', 'in_progress')
            ->assertJsonPath('data.assignee.name', 'Elena Vance')
            ->assertJsonCount(1, 'data.labels');

        $issueId = $createResponse->json('data.id');

        $this->getJson('/api/v1/issues?status=in_progress&search=workspace')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.key', 'NEX-1');

        $this->getJson('/api/v1/issues/NEX-1')
            ->assertOk()
            ->assertJsonPath('data.id', $issueId);

        $this->patchJson("/api/v1/issues/{$issueId}", [
            'status' => IssueStatus::Done->value,
            'priority' => IssuePriority::Urgent->value,
            'estimate' => 8,
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'done')
            ->assertJsonPath('data.priority', 'urgent')
            ->assertJsonPath('data.estimate', 8);

        $this->patchJson("/api/v1/issues/{$issueId}", ['status' => 'invalid_status'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status']);

        $this->getJson('/api/v1/issues/NEX-9999')->assertNotFound();
    }

    public function test_can_create_edit_and_delete_comments_with_issue_scoping(): void
    {
        $author = User::factory()->create(['name' => 'Marcus Chen']);
        $issueA = Issue::query()->create(['title' => 'Issue A']);
        $issueB = Issue::query()->create(['title' => 'Issue B']);

        $this->postJson("/api/v1/issues/{$issueA->id}/comments", ['body' => '   '])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['body']);

        $created = $this->postJson("/api/v1/issues/{$issueA->id}/comments", [
            'body' => 'First comment on Issue A',
            'author_id' => $author->id,
        ]);

        $created
            ->assertCreated()
            ->assertJsonPath('data.author_name', 'Marcus Chen')
            ->assertJsonPath('data.body', 'First comment on Issue A')
            ->assertJsonPath('data.edited_at', null);

        $commentId = $created->json('data.id');

        // Cross-issue edit/delete must return 404.
        $this->patchJson("/api/v1/issues/{$issueB->id}/comments/{$commentId}", ['body' => 'Hijack'])
            ->assertNotFound();

        $this->patchJson("/api/v1/issues/{$issueA->id}/comments/{$commentId}", [
            'body' => 'Updated comment text',
        ])
            ->assertOk()
            ->assertJsonPath('data.body', 'Updated comment text');

        $this->assertNotNull(
            $this->getJson("/api/v1/issues/{$issueA->id}/comments")->json('data.0.edited_at')
        );

        $this->deleteJson("/api/v1/issues/{$issueA->id}/comments/{$commentId}")
            ->assertNoContent();

        $this->getJson("/api/v1/issues/{$issueA->id}/comments")
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_can_manage_workspace_labels_and_attach_detach_or_sync_on_issues(): void
    {
        $issue = Issue::query()->create(['title' => 'Label test issue']);

        $createdLabel = $this->postJson('/api/v1/labels', [
            'name' => 'Security',
            'color' => '#EF4444',
            'description' => 'Security hardening tasks',
        ]);

        $createdLabel
            ->assertCreated()
            ->assertJsonPath('data.name', 'Security')
            ->assertJsonPath('data.color', '#ef4444');

        $labelId = $createdLabel->json('data.id');

        // Duplicate name and invalid color rejected.
        $this->postJson('/api/v1/labels', ['name' => 'Security', 'color' => 'red'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'color']);

        $this->postJson("/api/v1/issues/{$issue->id}/labels/{$labelId}")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $labelId);

        $this->deleteJson("/api/v1/issues/{$issue->id}/labels/{$labelId}")
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->putJson("/api/v1/issues/{$issue->id}/labels", ['label_ids' => [$labelId]])
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_relations_normalize_bidirectionally_and_reject_self_or_duplicates(): void
    {
        $blocker = Issue::query()->create(['title' => 'Database migration']);
        $blocked = Issue::query()->create(['title' => 'API rollout']);

        $this->postJson("/api/v1/issues/{$blocker->id}/relations", [
            'target_issue_id' => $blocker->id,
            'type' => IssueRelationType::Blocks->value,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['target_issue_id']);

        $created = $this->postJson("/api/v1/issues/{$blocker->id}/relations", [
            'target_issue_id' => $blocked->id,
            'type' => IssueRelationType::Blocks->value,
        ]);

        $created
            ->assertCreated()
            ->assertJsonPath('data.type', 'blocks')
            ->assertJsonPath('data.issue.id', $blocked->id);

        $relationId = $created->json('data.id');

        // Inverse duplicate from target side must be rejected.
        $this->postJson("/api/v1/issues/{$blocked->id}/relations", [
            'target_issue_id' => $blocker->id,
            'type' => IssueRelationType::BlockedBy->value,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['target_issue_id']);

        // Target issue detail automatically shows inverse "blocked_by" relation.
        $this->getJson("/api/v1/issues/{$blocked->id}")
            ->assertOk()
            ->assertJsonCount(1, 'data.relations')
            ->assertJsonPath('data.relations.0.type', 'blocked_by')
            ->assertJsonPath('data.relations.0.issue.id', $blocker->id);

        // Deleting from the target side cleans up both perspectives.
        $this->deleteJson("/api/v1/issues/{$blocked->id}/relations/{$relationId}")
            ->assertNoContent();

        $this->getJson("/api/v1/issues/{$blocker->id}/relations")
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_sub_issues_track_progress_and_prevent_hierarchy_cycles(): void
    {
        $parent = Issue::query()->create(['title' => 'Parent epic']);
        $standalone = Issue::query()->create(['title' => 'Existing task', 'status' => IssueStatus::Done]);

        $createdSub = $this->postJson("/api/v1/issues/{$parent->id}/sub-issues", [
            'title' => 'Child task 1',
            'priority' => IssuePriority::High->value,
        ]);

        $createdSub
            ->assertCreated()
            ->assertJsonPath('data.title', 'Child task 1');

        $childId = $createdSub->json('data.id');

        // Attach existing standalone issue as a sub-issue.
        $this->postJson("/api/v1/issues/{$parent->id}/sub-issues/attach", [
            'child_issue_id' => $standalone->id,
        ])->assertOk();

        // Attempting to attach parent under its own child must fail with 422.
        $this->postJson("/api/v1/issues/{$childId}/sub-issues/attach", [
            'child_issue_id' => $parent->id,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['child_issue_id']);

        // Progress reflects 1 done out of 2 sub-issues.
        $this->getJson("/api/v1/issues/{$parent->id}")
            ->assertOk()
            ->assertJsonPath('data.sub_issues_progress.total', 2)
            ->assertJsonPath('data.sub_issues_progress.completed', 1)
            ->assertJsonCount(2, 'data.sub_issues');

        // Detach is non-destructive (clears parent_id rather than deleting).
        $this->deleteJson("/api/v1/issues/{$parent->id}/sub-issues/{$standalone->id}")
            ->assertNoContent();

        $this->assertDatabaseHas('issues', [
            'id' => $standalone->id,
            'parent_id' => null,
        ]);
    }

    public function test_cors_allows_nextjs_frontend_origin_and_seeder_is_idempotent(): void
    {
        $this->seed(IssueWorkspaceSeeder::class);
        $this->seed(IssueWorkspaceSeeder::class);

        $this->getJson('/api/v1/issues')
            ->assertOk()
            ->assertJsonCount(7, 'data');

        $this->getJson('/api/v1/issues/NEX-1')
            ->assertOk()
            ->assertJsonPath('data.sub_issues_progress.total', 3)
            ->assertJsonPath('data.sub_issues_progress.completed', 1)
            ->assertJsonCount(3, 'data.comments')
            ->assertJsonCount(2, 'data.relations')
            ->assertJsonCount(3, 'data.labels');

        $this->getJson('/api/v1/issues/NEX-7')
            ->assertOk()
            ->assertJsonCount(0, 'data.comments')
            ->assertJsonCount(0, 'data.relations')
            ->assertJsonCount(0, 'data.labels')
            ->assertJsonCount(0, 'data.sub_issues');

        $this->options('/api/v1/issues', [], [
            'Origin' => 'http://localhost:3000',
            'Access-Control-Request-Method' => 'PATCH',
        ])
            ->assertSuccessful()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
    }
}
