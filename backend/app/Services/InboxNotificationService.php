<?php

namespace App\Services;

use App\Enums\InboxNotificationType;
use App\Enums\IssuePriority;
use App\Enums\IssueStatus;
use App\Models\InboxNotification;
use App\Models\Issue;
use App\Models\IssueComment;
use App\Models\User;
use App\Models\UserSession;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class InboxNotificationService
{
    public function resolveActor(Request $request, ?int $fallbackUserId = null): ?User
    {
        if ($request->user() instanceof User) {
            return $request->user();
        }

        $plainToken = $request->bearerToken();
        if ($plainToken === null || $plainToken === '') {
            $cookieToken = $request->cookies->get(UserSession::COOKIE_NAME);
            $plainToken = is_string($cookieToken) && $cookieToken !== '' ? $cookieToken : null;
        }

        if ($plainToken !== null && str_starts_with($plainToken, 'nxs_') && strlen($plainToken) >= 20) {
            $session = UserSession::query()
                ->with('user')
                ->where('token_hash', UserSession::hashToken($plainToken))
                ->first();

            if ($session !== null && $session->user !== null && ! $session->isRevoked() && ! $session->isExpired()) {
                return $session->user;
            }
        }

        return $fallbackUserId !== null ? User::query()->find($fallbackUserId) : null;
    }

    /**
     * Match @mentions against workspace users by full name, first name, email local-part, or full email.
     *
     * @return Collection<int, User>
     */
    public function extractMentionedUsers(?string $text): Collection
    {
        if ($text === null || trim($text) === '' || ! str_contains($text, '@')) {
            return collect();
        }

        $lowerText = mb_strtolower($text);
        $users = User::query()->get();

        return $users->filter(static function (User $user) use ($lowerText): bool {
            $fullName = mb_strtolower(trim($user->name));
            $firstName = mb_strtolower(Str::before($fullName, ' '));
            $email = mb_strtolower(trim($user->email));
            $emailLocal = mb_strtolower(Str::before($email, '@'));

            $candidates = array_filter(array_unique([
                $fullName,
                str_replace(' ', '', $fullName),
                str_replace(' ', '.', $fullName),
                $firstName,
                $email,
                $emailLocal,
            ]), static fn (string $token): bool => mb_strlen($token) >= 2);

            foreach ($candidates as $candidate) {
                $pattern = '/(?<![\p{L}\p{N}_])@'.preg_quote($candidate, '/').'(?![\p{L}\p{N}_])/u';
                if (preg_match($pattern, $lowerText) === 1) {
                    return true;
                }
            }

            return false;
        })->values();
    }

    public function recordComment(Issue $issue, IssueComment $comment, ?User $actor = null): void
    {
        $actorUser = $actor ?? ($comment->author_id ? User::query()->find($comment->author_id) : null);
        $actorId = $actorUser?->id;
        $actorName = $actorUser?->name ?? $comment->author_name ?? 'Team Member';
        $snippet = Str::limit(trim($comment->body), 180);

        $mentioned = $this->extractMentionedUsers($comment->body);
        $notifiedIds = [];

        foreach ($mentioned as $recipient) {
            if ($recipient->id === $actorId) {
                continue;
            }
            $this->createNotification(
                recipientId: $recipient->id,
                actorId: $actorId,
                actorName: $actorName,
                issueId: $issue->id,
                type: InboxNotificationType::Mention,
                title: "mentioned you in {$issue->key}",
                body: $snippet,
                isImportant: true,
            );
            $notifiedIds[$recipient->id] = true;
        }

        $participantIds = collect([
            $issue->assignee_id,
            $issue->reporter_id,
            ...$issue->comments()->whereNotNull('author_id')->pluck('author_id')->all(),
        ])
            ->filter(static fn (mixed $id): bool => is_int($id) && $id !== $actorId && ! isset($notifiedIds[$id]))
            ->unique();

        foreach ($participantIds as $recipientId) {
            $this->createNotification(
                recipientId: $recipientId,
                actorId: $actorId,
                actorName: $actorName,
                issueId: $issue->id,
                type: InboxNotificationType::Comment,
                title: "commented on {$issue->key}",
                body: $snippet,
                isImportant: false,
            );
        }
    }

    public function recordIssueCreated(Issue $issue, ?User $actor = null): void
    {
        $actorId = $actor?->id ?? $issue->reporter_id;
        $actorName = $actor?->name ?? ($issue->reporter?->name ?? 'Team Member');
        $notifiedIds = [];

        foreach ($this->extractMentionedUsers($issue->description) as $recipient) {
            if ($recipient->id === $actorId) {
                continue;
            }
            $this->createNotification(
                recipientId: $recipient->id,
                actorId: $actorId,
                actorName: $actorName,
                issueId: $issue->id,
                type: InboxNotificationType::Mention,
                title: "mentioned you in {$issue->key}",
                body: Str::limit((string) $issue->description, 180),
                isImportant: true,
            );
            $notifiedIds[$recipient->id] = true;
        }

        if ($issue->assignee_id !== null && $issue->assignee_id !== $actorId) {
            $isHigh = in_array($issue->priority, [IssuePriority::Urgent, IssuePriority::High], true);
            $this->createNotification(
                recipientId: $issue->assignee_id,
                actorId: $actorId,
                actorName: $actorName,
                issueId: $issue->id,
                type: InboxNotificationType::Assignment,
                title: "assigned {$issue->key} to you",
                body: $issue->title,
                isImportant: $isHigh,
            );
            $notifiedIds[$issue->assignee_id] = true;
        }

        // Notify workspace stakeholders for urgent/high new project activity
        if (in_array($issue->priority, [IssuePriority::Urgent, IssuePriority::High], true)) {
            $teamRecipients = $this->workspaceRecipientIds($issue)
                ->filter(static fn (int $id): bool => $id !== $actorId && ! isset($notifiedIds[$id]));

            foreach ($teamRecipients as $recipientId) {
                $priorityLabel = ucfirst($issue->priority->value);
                $this->createNotification(
                    recipientId: $recipientId,
                    actorId: $actorId,
                    actorName: $actorName,
                    issueId: $issue->id,
                    type: InboxNotificationType::Activity,
                    title: "created {$priorityLabel} issue {$issue->key}",
                    body: $issue->title,
                    isImportant: $issue->priority === IssuePriority::Urgent,
                );
            }
        }
    }

    /**
     * @param  array<string, mixed>  $before
     */
    public function recordIssueUpdated(Issue $issue, array $before, ?User $actor = null): void
    {
        $actorId = $actor?->id;
        $actorName = $actor?->name ?? 'Team Member';

        // 1. Assignment changed
        $oldAssigneeId = $before['assignee_id'] ?? null;
        if ($issue->assignee_id !== null && $issue->assignee_id !== $oldAssigneeId && $issue->assignee_id !== $actorId) {
            $this->createNotification(
                recipientId: $issue->assignee_id,
                actorId: $actorId,
                actorName: $actorName,
                issueId: $issue->id,
                type: InboxNotificationType::Assignment,
                title: "assigned {$issue->key} to you",
                body: $issue->title,
                isImportant: in_array($issue->priority, [IssuePriority::Urgent, IssuePriority::High], true),
            );
        }

        // 2. Status changed
        $oldStatus = $before['status'] instanceof IssueStatus
            ? $before['status']->value
            : (string) ($before['status'] ?? '');
        $newStatus = $issue->status->value;
        if ($oldStatus !== '' && $oldStatus !== $newStatus) {
            $statusLabel = $this->formatStatusLabel($issue->status);
            $recipients = collect([$issue->assignee_id, $issue->reporter_id])
                ->filter(static fn (mixed $id): bool => is_int($id) && $id !== $actorId)
                ->unique();

            foreach ($recipients as $recipientId) {
                $this->createNotification(
                    recipientId: $recipientId,
                    actorId: $actorId,
                    actorName: $actorName,
                    issueId: $issue->id,
                    type: InboxNotificationType::Activity,
                    title: "moved {$issue->key} to {$statusLabel}",
                    body: $issue->title,
                    isImportant: $issue->status === IssueStatus::InReview,
                );
            }
        }

        // 3. Priority escalated
        $oldPriority = $before['priority'] instanceof IssuePriority
            ? $before['priority']->value
            : (string) ($before['priority'] ?? '');
        $newPriority = $issue->priority->value;
        if (
            $oldPriority !== ''
            && $oldPriority !== $newPriority
            && in_array($issue->priority, [IssuePriority::Urgent, IssuePriority::High], true)
        ) {
            $priorityLabel = ucfirst($newPriority);
            $recipients = collect([$issue->assignee_id, $issue->reporter_id])
                ->filter(static fn (mixed $id): bool => is_int($id) && $id !== $actorId)
                ->unique();

            foreach ($recipients as $recipientId) {
                $this->createNotification(
                    recipientId: $recipientId,
                    actorId: $actorId,
                    actorName: $actorName,
                    issueId: $issue->id,
                    type: InboxNotificationType::Activity,
                    title: "set {$issue->key} priority to {$priorityLabel}",
                    body: $issue->title,
                    isImportant: $issue->priority === IssuePriority::Urgent,
                );
            }
        }

        // 4. Newly added @mentions in description
        $oldDesc = is_string($before['description'] ?? null) ? $before['description'] : '';
        $newDesc = is_string($issue->description) ? $issue->description : '';
        if ($newDesc !== '' && $newDesc !== $oldDesc) {
            $oldMentionIds = $this->extractMentionedUsers($oldDesc)->pluck('id')->all();
            $newMentions = $this->extractMentionedUsers($newDesc)
                ->filter(static fn (User $u): bool => $u->id !== $actorId && ! in_array($u->id, $oldMentionIds, true));

            foreach ($newMentions as $recipient) {
                $this->createNotification(
                    recipientId: $recipient->id,
                    actorId: $actorId,
                    actorName: $actorName,
                    issueId: $issue->id,
                    type: InboxNotificationType::Mention,
                    title: "mentioned you in {$issue->key}",
                    body: Str::limit($newDesc, 180),
                    isImportant: true,
                );
            }
        }
    }

    public function recordSubIssueCreated(Issue $parent, Issue $subIssue, ?User $actor = null): void
    {
        $actorId = $actor?->id;
        $actorName = $actor?->name ?? 'Team Member';

        $recipients = collect([$parent->assignee_id, $parent->reporter_id])
            ->filter(static fn (mixed $id): bool => is_int($id) && $id !== $actorId)
            ->unique();

        foreach ($recipients as $recipientId) {
            $this->createNotification(
                recipientId: $recipientId,
                actorId: $actorId,
                actorName: $actorName,
                issueId: $parent->id,
                type: InboxNotificationType::Activity,
                title: "added sub-issue {$subIssue->key} to {$parent->key}",
                body: $subIssue->title,
                isImportant: false,
            );
        }

        if ($subIssue->assignee_id !== null && $subIssue->assignee_id !== $actorId) {
            $this->createNotification(
                recipientId: $subIssue->assignee_id,
                actorId: $actorId,
                actorName: $actorName,
                issueId: $subIssue->id,
                type: InboxNotificationType::Assignment,
                title: "assigned {$subIssue->key} to you",
                body: $subIssue->title,
                isImportant: false,
            );
        }
    }

    public function seedWelcomeForNewUser(User $user): void
    {
        $latestIssue = Issue::query()->orderBy('id')->first();

        $this->createNotification(
            recipientId: $user->id,
            actorId: null,
            actorName: 'Nexus Workspace',
            issueId: $latestIssue?->id,
            type: InboxNotificationType::Activity,
            title: 'Welcome to your Nexus Inbox',
            body: 'Stay updated on @mentions, comments, assignments, and project activity right here. Star important items or snooze updates for later.',
            isImportant: true,
        );
    }

    private function createNotification(
        int $recipientId,
        ?int $actorId,
        string $actorName,
        ?int $issueId,
        InboxNotificationType $type,
        string $title,
        ?string $body,
        bool $isImportant,
    ): InboxNotification {
        return InboxNotification::query()->create([
            'user_id' => $recipientId,
            'actor_id' => $actorId,
            'actor_name' => $actorName,
            'issue_id' => $issueId,
            'type' => $type,
            'title' => $title,
            'body' => $body,
            'is_important' => $isImportant,
        ]);
    }

    /**
     * @return Collection<int, int>
     */
    private function workspaceRecipientIds(Issue $issue): Collection
    {
        if ($issue->workspace_id !== null) {
            return $issue->workspace()
                ->first()
                ?->memberships()
                ->pluck('user_id')
                ->map(static fn (mixed $id): int => (int) $id) ?? collect();
        }

        return User::query()->limit(10)->pluck('id')->map(static fn (mixed $id): int => (int) $id);
    }

    private function formatStatusLabel(IssueStatus $status): string
    {
        return match ($status) {
            IssueStatus::Backlog => 'Backlog',
            IssueStatus::Todo => 'Todo',
            IssueStatus::InProgress => 'In Progress',
            IssueStatus::InReview => 'In Review',
            IssueStatus::Done => 'Done',
            IssueStatus::Canceled => 'Canceled',
        };
    }
}
