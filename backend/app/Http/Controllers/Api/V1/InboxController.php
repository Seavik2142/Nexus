<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\InboxNotificationType;
use App\Enums\IssueStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\InboxNotificationResource;
use App\Models\InboxNotification;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;

class InboxController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $filter = $request->string('filter', 'all')->toString();
        $sort = $request->string('sort', 'recent')->toString();
        $search = trim($request->string('search', '')->toString());

        $query = InboxNotification::query()
            ->where('user_id', $user->id)
            ->with([
                'actor',
                'issue' => static function ($q): void {
                    $q->with(['labels', 'assignee', 'parent'])
                        ->withCount([
                            'comments',
                            'subIssues',
                            'subIssues as completed_sub_issues_count' => static fn (Builder $sub): Builder => $sub->where('status', IssueStatus::Done->value),
                            'outgoingRelations',
                            'incomingRelations',
                        ]);
                },
            ]);

        if ($filter === 'snoozed') {
            $query->snoozed();
        } elseif ($filter === 'archived') {
            $query->archived();
        } else {
            $query->active();

            if ($filter === 'unread') {
                $query->unread();
            } elseif ($filter === 'important') {
                $query->where('is_important', true);
            } elseif (in_array($filter, InboxNotificationType::values(), true)) {
                $query->where('type', $filter);
            }
        }

        if ($search !== '') {
            $term = mb_strtolower($search);
            $query->where(static function (Builder $q) use ($term): void {
                $q->whereRaw('LOWER(title) LIKE ?', ["%{$term}%"])
                    ->orWhereRaw('LOWER(COALESCE(body, \'\')) LIKE ?', ["%{$term}%"])
                    ->orWhereRaw('LOWER(actor_name) LIKE ?', ["%{$term}%"])
                    ->orWhereHas('issue', static function (Builder $iq) use ($term): void {
                        $iq->whereRaw('LOWER(key) LIKE ?', ["%{$term}%"])
                            ->orWhereRaw('LOWER(title) LIKE ?', ["%{$term}%"]);
                    });
            });
        }

        if ($sort === 'important') {
            $query->orderByDesc('is_important')->orderByRaw('CASE WHEN read_at IS NULL THEN 0 ELSE 1 END')->orderByDesc('created_at');
        } elseif ($sort === 'unread') {
            $query->orderByRaw('CASE WHEN read_at IS NULL THEN 0 ELSE 1 END')->orderByDesc('created_at');
        } else {
            $query->orderByDesc('created_at')->orderByDesc('id');
        }

        $notifications = $query->limit(100)->get();

        return response()->json([
            'data' => InboxNotificationResource::collection($notifications)->resolve($request),
            'meta' => [
                'counts' => $this->buildCounts($user),
            ],
        ]);
    }

    public function update(Request $request, InboxNotification $notification): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        abort_unless($notification->user_id === $user->id, Response::HTTP_FORBIDDEN, 'You do not have access to this notification.');

        $validated = $request->validate([
            'is_read' => ['sometimes', 'boolean'],
            'is_important' => ['sometimes', 'boolean'],
            'archived' => ['sometimes', 'boolean'],
            'snoozed_until' => ['sometimes', 'nullable', 'date'],
        ]);

        if (array_key_exists('is_read', $validated)) {
            $notification->read_at = $validated['is_read'] ? now() : null;
        }

        if (array_key_exists('is_important', $validated)) {
            $notification->is_important = (bool) $validated['is_important'];
        }

        if (array_key_exists('archived', $validated)) {
            $notification->archived_at = $validated['archived'] ? now() : null;
            if ($validated['archived']) {
                $notification->snoozed_until = null;
            }
        }

        if (array_key_exists('snoozed_until', $validated)) {
            $notification->snoozed_until = $validated['snoozed_until'] !== null
                ? Carbon::parse($validated['snoozed_until'])
                : null;
            if ($notification->snoozed_until !== null) {
                $notification->archived_at = null;
            }
        }

        $notification->save();
        $notification->load([
            'actor',
            'issue' => static function ($q): void {
                $q->with(['labels', 'assignee', 'parent'])
                    ->withCount([
                        'comments',
                        'subIssues',
                        'subIssues as completed_sub_issues_count' => static fn (Builder $sub): Builder => $sub->where('status', IssueStatus::Done->value),
                        'outgoingRelations',
                        'incomingRelations',
                    ]);
            },
        ]);

        return response()->json([
            'data' => (new InboxNotificationResource($notification))->resolve($request),
            'meta' => [
                'counts' => $this->buildCounts($user),
            ],
        ]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        InboxNotification::query()
            ->where('user_id', $user->id)
            ->active()
            ->unread()
            ->update(['read_at' => now()]);

        return response()->json([
            'meta' => [
                'counts' => $this->buildCounts($user),
            ],
        ]);
    }

    public function archiveRead(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        InboxNotification::query()
            ->where('user_id', $user->id)
            ->active()
            ->whereNotNull('read_at')
            ->update(['archived_at' => now()]);

        return response()->json([
            'meta' => [
                'counts' => $this->buildCounts($user),
            ],
        ]);
    }

    public function destroy(Request $request, InboxNotification $notification): Response
    {
        /** @var User $user */
        $user = $request->user();
        abort_unless($notification->user_id === $user->id, Response::HTTP_FORBIDDEN, 'You do not have access to this notification.');

        $notification->delete();

        return response()->noContent();
    }

    /**
     * @return array<string, int>
     */
    private function buildCounts(User $user): array
    {
        $activeQuery = InboxNotification::query()
            ->where('user_id', $user->id)
            ->active();

        return [
            'all' => (clone $activeQuery)->count(),
            'unread' => (clone $activeQuery)->unread()->count(),
            'important' => (clone $activeQuery)->where('is_important', true)->count(),
            'mention' => (clone $activeQuery)->where('type', InboxNotificationType::Mention->value)->count(),
            'comment' => (clone $activeQuery)->where('type', InboxNotificationType::Comment->value)->count(),
            'assignment' => (clone $activeQuery)->where('type', InboxNotificationType::Assignment->value)->count(),
            'activity' => (clone $activeQuery)->where('type', InboxNotificationType::Activity->value)->count(),
            'snoozed' => InboxNotification::query()->where('user_id', $user->id)->snoozed()->count(),
            'archived' => InboxNotification::query()->where('user_id', $user->id)->archived()->count(),
        ];
    }
}
