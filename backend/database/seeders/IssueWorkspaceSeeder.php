<?php

namespace Database\Seeders;

use App\Enums\InboxNotificationType;
use App\Enums\IssuePriority;
use App\Enums\IssueRelationType;
use App\Enums\IssueStatus;
use App\Enums\WorkspaceRole;
use App\Models\InboxNotification;
use App\Models\Issue;
use App\Models\IssueComment;
use App\Models\IssueRelation;
use App\Models\Label;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Database\Seeder;

class IssueWorkspaceSeeder extends Seeder
{
    public function run(): void
    {
        $mao = User::query()->firstOrCreate(
            ['email' => 'seavik@nexus.dev'],
            ['name' => 'Mao Seavik', 'password' => bcrypt('password')]
        );

        $elena = User::query()->firstOrCreate(
            ['email' => 'elena@nexus.dev'],
            ['name' => 'Elena Vance', 'password' => bcrypt('password')]
        );

        $marcus = User::query()->firstOrCreate(
            ['email' => 'marcus@nexus.dev'],
            ['name' => 'Marcus Chen', 'password' => bcrypt('password')]
        );

        $priya = User::query()->firstOrCreate(
            ['email' => 'priya@nexus.dev'],
            ['name' => 'Priya Patel', 'password' => bcrypt('password')]
        );

        $workspace = Workspace::query()->firstOrCreate(
            ['slug' => 'nexus-engineering'],
            [
                'name' => 'Nexus Engineering',
                'description' => 'Core product engineering workspace for Nexus.',
                'owner_id' => $mao->id,
            ]
        );

        foreach ([
            [$mao, WorkspaceRole::Owner],
            [$elena, WorkspaceRole::Admin],
            [$marcus, WorkspaceRole::Member],
            [$priya, WorkspaceRole::Member],
        ] as [$memberUser, $role]) {
            WorkspaceMember::query()->firstOrCreate(
                ['workspace_id' => $workspace->id, 'user_id' => $memberUser->id],
                ['role' => $role]
            );
        }

        $labelDefinitions = [
            ['name' => 'Frontend', 'color' => '#6366f1', 'description' => 'Next.js, React, TypeScript, and UI components'],
            ['name' => 'Backend', 'color' => '#ef4444', 'description' => 'Laravel APIs, migrations, and domain logic'],
            ['name' => 'API', 'color' => '#06b6d4', 'description' => 'REST contracts, validation, and serialization'],
            ['name' => 'UX Polish', 'color' => '#ec4899', 'description' => 'Interaction states, skeletons, and accessibility'],
            ['name' => 'Bug', 'color' => '#f97316', 'description' => 'Defects and unexpected behavior'],
            ['name' => 'Performance', 'color' => '#10b981', 'description' => 'Query latency, caching, and bundle size'],
        ];

        $labels = [];
        foreach ($labelDefinitions as $definition) {
            $labels[$definition['name']] = Label::query()->updateOrCreate(
                ['name' => $definition['name']],
                ['color' => $definition['color'], 'description' => $definition['description']]
            );
        }

        $epicIssue = Issue::query()->firstOrCreate(
            ['key' => 'NEX-1'],
            [
                'title' => 'Ship interactive Issue Detail Panel and collaboration controls',
                'description' => "Design and implement the full-stack issue detail workspace for Nexus.\n\n### Acceptance Criteria\n- Inline editable title, description, status, priority, assignee, estimate, and due date\n- Labels picker with search, toggle attach/detach, and inline label creation\n- Sub-issues list with completion progress bar, quick status toggle, create, and unlink\n- Bidirectional issue relations (blocks, blocked by, relates to, duplicates)\n- Threaded comments with create, edit, and delete plus loading, empty, and error recovery states",
                'status' => IssueStatus::InProgress,
                'priority' => IssuePriority::Urgent,
                'assignee_id' => $mao->id,
                'reporter_id' => $elena->id,
                'due_date' => now()->addDays(5)->toDateString(),
                'estimate' => 8,
            ]
        );
        $epicIssue->labels()->syncWithoutDetaching([
            $labels['Frontend']->id,
            $labels['Backend']->id,
            $labels['UX Polish']->id,
        ]);

        $sub1 = Issue::query()->firstOrCreate(
            ['key' => 'NEX-2'],
            [
                'title' => 'Build versioned /api/v1 REST endpoints for comments, labels, and relations',
                'description' => 'Expose consistent JSON resources with FormRequest validation, cycle prevention on parent/sub-issue links, and bidirectional relation normalization.',
                'status' => IssueStatus::Done,
                'priority' => IssuePriority::High,
                'parent_id' => $epicIssue->id,
                'assignee_id' => $marcus->id,
                'reporter_id' => $mao->id,
                'due_date' => now()->addDays(1)->toDateString(),
                'estimate' => 3,
            ]
        );
        $sub1->labels()->syncWithoutDetaching([$labels['Backend']->id, $labels['API']->id]);

        $sub2 = Issue::query()->firstOrCreate(
            ['key' => 'NEX-3'],
            [
                'title' => 'Add loading skeletons, empty states, and retryable error banners',
                'description' => 'Ensure every collaboration panel (detail view, comments, labels, relations, sub-issues) gracefully handles slow networks, empty lists, and server validation errors without losing user input.',
                'status' => IssueStatus::InReview,
                'priority' => IssuePriority::High,
                'parent_id' => $epicIssue->id,
                'assignee_id' => $elena->id,
                'reporter_id' => $mao->id,
                'due_date' => now()->addDays(3)->toDateString(),
                'estimate' => 3,
            ]
        );
        $sub2->labels()->syncWithoutDetaching([$labels['Frontend']->id, $labels['UX Polish']->id]);

        $sub3 = Issue::query()->firstOrCreate(
            ['key' => 'NEX-4'],
            [
                'title' => 'Support keyboard shortcut (Cmd/Ctrl+Enter) in comment composer',
                'description' => 'Allow fast submission from the comment textarea and display inline editing badges when comments are updated.',
                'status' => IssueStatus::Todo,
                'priority' => IssuePriority::Medium,
                'parent_id' => $epicIssue->id,
                'assignee_id' => $priya->id,
                'reporter_id' => $elena->id,
                'estimate' => 2,
            ]
        );
        $sub3->labels()->syncWithoutDetaching([$labels['Frontend']->id]);

        $corsIssue = Issue::query()->firstOrCreate(
            ['key' => 'NEX-5'],
            [
                'title' => 'Configure Laravel CORS and Next.js API client error normalization',
                'description' => 'Allow local Next.js origins (:3000) to communicate with Laravel (:8000) and map 422 field validation responses into typed ApiError instances.',
                'status' => IssueStatus::Done,
                'priority' => IssuePriority::High,
                'assignee_id' => $marcus->id,
                'reporter_id' => $mao->id,
                'estimate' => 2,
            ]
        );
        $corsIssue->labels()->syncWithoutDetaching([$labels['Backend']->id, $labels['API']->id]);

        $perfIssue = Issue::query()->firstOrCreate(
            ['key' => 'NEX-6'],
            [
                'title' => 'Audit eager loading queries on issue detail endpoint',
                'description' => 'Verify there are no N+1 queries when fetching labels, comments, sub-issues, and bidirectional relations in a single GET /api/v1/issues/{id} call.',
                'status' => IssueStatus::Todo,
                'priority' => IssuePriority::Medium,
                'assignee_id' => $priya->id,
                'reporter_id' => $marcus->id,
                'due_date' => now()->addDays(9)->toDateString(),
                'estimate' => 3,
            ]
        );
        $perfIssue->labels()->syncWithoutDetaching([$labels['Backend']->id, $labels['Performance']->id]);

        // Intentionally clean issue with no comments, labels, relations, or sub-issues to showcase empty states.
        $backlogIssue = Issue::query()->firstOrCreate(
            ['key' => 'NEX-7'],
            [
                'title' => 'Explore realtime WebSocket updates for collaborative comments',
                'description' => null,
                'status' => IssueStatus::Backlog,
                'priority' => IssuePriority::Low,
                'assignee_id' => null,
                'reporter_id' => $mao->id,
                'estimate' => null,
            ]
        );

        IssueRelation::query()->firstOrCreate([
            'source_issue_id' => $corsIssue->id,
            'target_issue_id' => $epicIssue->id,
            'type' => IssueRelationType::Blocks,
        ]);

        IssueRelation::query()->firstOrCreate([
            'source_issue_id' => $epicIssue->id,
            'target_issue_id' => $perfIssue->id,
            'type' => IssueRelationType::RelatesTo,
        ]);

        if ($epicIssue->comments()->count() === 0) {
            IssueComment::query()->create([
                'issue_id' => $epicIssue->id,
                'author_id' => $elena->id,
                'author_name' => $elena->name,
                'body' => 'Wireframes and interaction states are locked in. Keeping the inspector on the right rail makes status, priority, and labels accessible without losing reading context.',
                'created_at' => now()->subHours(6),
                'updated_at' => now()->subHours(6),
            ]);

            IssueComment::query()->create([
                'issue_id' => $epicIssue->id,
                'author_id' => $marcus->id,
                'author_name' => $marcus->name,
                'body' => 'The /api/v1/issues/{issue} payload eager-loads labels, comments, sub-issues, and normalized bidirectional relations in one round-trip. Cycle checks are enforced on parent_id updates too.',
                'created_at' => now()->subHours(3),
                'updated_at' => now()->subHours(2),
                'edited_at' => now()->subHours(2),
            ]);

            IssueComment::query()->create([
                'issue_id' => $epicIssue->id,
                'author_id' => $mao->id,
                'author_name' => $mao->name,
                'body' => 'Awesome! Let us make sure NEX-7 stays clean without comments or relations so anyone reviewing the repo can test empty states right away.',
                'created_at' => now()->subMinutes(45),
                'updated_at' => now()->subMinutes(45),
            ]);
        }

        if ($sub3->comments()->count() === 0) {
            IssueComment::query()->create([
                'issue_id' => $sub3->id,
                'author_id' => $priya->id,
                'author_name' => $priya->name,
                'body' => 'I will bind Meta+Enter on macOS and Ctrl+Enter on Windows/Linux inside the comment textarea.',
                'created_at' => now()->subHour(),
                'updated_at' => now()->subHour(),
            ]);
        }

        Issue::query()->whereNull('workspace_id')->update(['workspace_id' => $workspace->id]);

        if (InboxNotification::query()->where('user_id', $mao->id)->count() === 0) {
            $seededNotifications = [
                [
                    'user_id' => $mao->id,
                    'actor_id' => $elena->id,
                    'actor_name' => $elena->name,
                    'issue_id' => $epicIssue->id,
                    'type' => InboxNotificationType::Mention,
                    'title' => 'mentioned you in NEX-1',
                    'body' => '@Mao Seavik Wireframes and interaction states are locked in — can you double-check the right properties rail spacing before release?',
                    'is_important' => true,
                    'read_at' => null,
                    'created_at' => now()->subMinutes(18),
                    'updated_at' => now()->subMinutes(18),
                ],
                [
                    'user_id' => $mao->id,
                    'actor_id' => $marcus->id,
                    'actor_name' => $marcus->name,
                    'issue_id' => $epicIssue->id,
                    'type' => InboxNotificationType::Comment,
                    'title' => 'commented on NEX-1',
                    'body' => 'Eager-loading labels, comments, sub-issues, and normalized bidirectional relations in one round-trip is verified with cycle protection.',
                    'is_important' => false,
                    'read_at' => null,
                    'created_at' => now()->subHours(1),
                    'updated_at' => now()->subHours(1),
                ],
                [
                    'user_id' => $mao->id,
                    'actor_id' => $elena->id,
                    'actor_name' => $elena->name,
                    'issue_id' => $epicIssue->id,
                    'type' => InboxNotificationType::Assignment,
                    'title' => 'assigned NEX-1 to you',
                    'body' => 'Ship interactive Issue Detail Panel and collaboration controls',
                    'is_important' => true,
                    'read_at' => null,
                    'created_at' => now()->subHours(2),
                    'updated_at' => now()->subHours(2),
                ],
                [
                    'user_id' => $mao->id,
                    'actor_id' => $elena->id,
                    'actor_name' => $elena->name,
                    'issue_id' => $sub2->id,
                    'type' => InboxNotificationType::Activity,
                    'title' => 'moved NEX-3 to In Review',
                    'body' => 'Add loading skeletons, empty states, and retryable error banners — ready for review.',
                    'is_important' => true,
                    'read_at' => null,
                    'created_at' => now()->subHours(3),
                    'updated_at' => now()->subHours(3),
                ],
                [
                    'user_id' => $mao->id,
                    'actor_id' => $priya->id,
                    'actor_name' => $priya->name,
                    'issue_id' => $sub3->id,
                    'type' => InboxNotificationType::Comment,
                    'title' => 'commented on NEX-4',
                    'body' => 'I bound Meta+Enter on macOS and Ctrl+Enter on Windows/Linux inside the comment composer.',
                    'is_important' => false,
                    'read_at' => now()->subHours(4),
                    'updated_at' => now()->subHours(4),
                    'created_at' => now()->subHours(5),
                ],
                [
                    'user_id' => $mao->id,
                    'actor_id' => $marcus->id,
                    'actor_name' => $marcus->name,
                    'issue_id' => $sub1->id,
                    'type' => InboxNotificationType::Activity,
                    'title' => 'completed NEX-2',
                    'body' => 'REST endpoints for comments, labels, and relations shipped and verified.',
                    'is_important' => false,
                    'read_at' => now()->subHours(6),
                    'updated_at' => now()->subHours(6),
                    'created_at' => now()->subHours(7),
                ],
                [
                    'user_id' => $mao->id,
                    'actor_id' => $priya->id,
                    'actor_name' => $priya->name,
                    'issue_id' => $backlogIssue->id,
                    'type' => InboxNotificationType::Activity,
                    'title' => 'queued NEX-7 for project triage',
                    'body' => 'Explore realtime WebSocket updates for collaborative comments (Unassigned · Backlog).',
                    'is_important' => false,
                    'read_at' => null,
                    'created_at' => now()->subHours(9),
                    'updated_at' => now()->subHours(9),
                ],
            ];

            foreach ($seededNotifications as $row) {
                InboxNotification::query()->create($row);
            }
        }
    }
}
