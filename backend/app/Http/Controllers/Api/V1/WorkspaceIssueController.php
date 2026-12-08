<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\IssuePriority;
use App\Enums\IssueStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\IssueDetailResource;
use App\Http\Resources\IssueSummaryResource;
use App\Models\Issue;
use App\Models\User;
use App\Models\Workspace;
use App\Services\InboxNotificationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class WorkspaceIssueController extends Controller
{
    public function index(Request $request, Workspace $workspace): AnonymousResourceCollection
    {
        $query = $workspace->issues()
            ->with(['labels', 'assignee', 'parent'])
            ->withCount([
                'comments',
                'subIssues',
                'subIssues as completed_sub_issues_count' => static fn (Builder $q): Builder => $q->where('status', IssueStatus::Done->value),
                'outgoingRelations',
                'incomingRelations',
            ]);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->toString());
        }

        if ($request->filled('priority')) {
            $query->where('priority', $request->string('priority')->toString());
        }

        if ($request->filled('search')) {
            $term = mb_strtolower(trim($request->string('search')->toString()));
            $query->where(static function (Builder $q) use ($term): void {
                $q->whereRaw('LOWER(key) LIKE ?', ["%{$term}%"])
                    ->orWhereRaw('LOWER(title) LIKE ?', ["%{$term}%"]);
            });
        }

        return IssueSummaryResource::collection(
            $query->orderByDesc('updated_at')->orderBy('id')->get()
        );
    }

    public function store(Request $request, Workspace $workspace): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'status' => ['sometimes', 'string', Rule::in(IssueStatus::values())],
            'priority' => ['sometimes', 'string', Rule::in(IssuePriority::values())],
            'assignee_id' => ['nullable', 'integer', 'exists:users,id'],
            'due_date' => ['nullable', 'date_format:Y-m-d'],
            'estimate' => ['nullable', 'integer', 'min:0', 'max:100'],
        ]);

        $title = trim($validated['title']);
        if ($title === '') {
            throw ValidationException::withMessages([
                'title' => ['The issue title cannot be empty.'],
            ]);
        }

        $issue = Issue::query()->create([
            'workspace_id' => $workspace->id,
            'title' => $title,
            'description' => $validated['description'] ?? null,
            'status' => $validated['status'] ?? IssueStatus::Todo->value,
            'priority' => $validated['priority'] ?? IssuePriority::Medium->value,
            'assignee_id' => $validated['assignee_id'] ?? null,
            'reporter_id' => $user->id,
            'due_date' => $validated['due_date'] ?? null,
            'estimate' => $validated['estimate'] ?? null,
        ]);

        app(InboxNotificationService::class)->recordIssueCreated($issue, $user);

        return (new IssueDetailResource($this->loadDetail($issue)))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function show(Workspace $workspace, Issue $issue): IssueDetailResource
    {
        abort_unless($issue->workspace_id === $workspace->id, Response::HTTP_NOT_FOUND);

        return new IssueDetailResource($this->loadDetail($issue));
    }

    public function update(Request $request, Workspace $workspace, Issue $issue): IssueDetailResource
    {
        abort_unless($issue->workspace_id === $workspace->id, Response::HTTP_NOT_FOUND);

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'status' => ['sometimes', 'required', 'string', Rule::in(IssueStatus::values())],
            'priority' => ['sometimes', 'required', 'string', Rule::in(IssuePriority::values())],
            'assignee_id' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
            'due_date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'estimate' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:100'],
        ]);

        $before = [
            'assignee_id' => $issue->assignee_id,
            'status' => $issue->status,
            'priority' => $issue->priority,
            'description' => $issue->description,
        ];

        $issue->fill($validated)->save();

        /** @var User|null $actor */
        $actor = $request->user();
        app(InboxNotificationService::class)->recordIssueUpdated($issue, $before, $actor);

        return new IssueDetailResource($this->loadDetail($issue));
    }

    public function destroy(Workspace $workspace, Issue $issue): Response
    {
        abort_unless($issue->workspace_id === $workspace->id, Response::HTTP_NOT_FOUND);

        $issue->delete();

        return response()->noContent();
    }

    private function loadDetail(Issue $issue): Issue
    {
        return $issue->load([
            'parent',
            'assignee',
            'reporter',
            'labels',
            'comments.author',
            'subIssues.assignee',
            'subIssues.labels',
            'outgoingRelations.targetIssue',
            'incomingRelations.sourceIssue',
        ]);
    }
}
