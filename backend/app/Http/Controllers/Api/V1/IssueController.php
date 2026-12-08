<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\IssuePriority;
use App\Enums\IssueStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\IssueDetailResource;
use App\Http\Resources\IssueSummaryResource;
use App\Models\Issue;
use App\Services\InboxNotificationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class IssueController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Issue::query()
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

        if ($request->filled('label')) {
            $labelFilter = $request->string('label')->toString();
            $query->whereHas('labels', static function (Builder $q) use ($labelFilter): void {
                if (is_numeric($labelFilter)) {
                    $q->where('labels.id', (int) $labelFilter);
                } else {
                    $q->where('labels.name', $labelFilter);
                }
            });
        }

        if ($request->boolean('top_level')) {
            $query->whereNull('parent_id');
        }

        if ($request->filled('search')) {
            $term = mb_strtolower(trim($request->string('search')->toString()));
            $query->where(static function (Builder $q) use ($term): void {
                $q->whereRaw('LOWER(key) LIKE ?', ["%{$term}%"])
                    ->orWhereRaw('LOWER(title) LIKE ?', ["%{$term}%"])
                    ->orWhereRaw('LOWER(COALESCE(description, \'\')) LIKE ?', ["%{$term}%"]);
            });
        }

        $issues = $query->orderByDesc('updated_at')->orderBy('id')->get();

        return IssueSummaryResource::collection($issues);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'status' => ['sometimes', 'string', Rule::in(IssueStatus::values())],
            'priority' => ['sometimes', 'string', Rule::in(IssuePriority::values())],
            'parent_id' => ['nullable', 'integer', 'exists:issues,id'],
            'assignee_id' => ['nullable', 'integer', 'exists:users,id'],
            'reporter_id' => ['nullable', 'integer', 'exists:users,id'],
            'due_date' => ['nullable', 'date_format:Y-m-d'],
            'estimate' => ['nullable', 'integer', 'min:0', 'max:100'],
            'label_ids' => ['sometimes', 'array'],
            'label_ids.*' => ['integer', 'exists:labels,id'],
        ]);

        $title = trim($validated['title']);
        if ($title === '') {
            throw ValidationException::withMessages([
                'title' => ['The issue title cannot be empty.'],
            ]);
        }

        $issue = Issue::query()->create([
            'title' => $title,
            'description' => $validated['description'] ?? null,
            'status' => $validated['status'] ?? IssueStatus::Todo->value,
            'priority' => $validated['priority'] ?? IssuePriority::Medium->value,
            'parent_id' => $validated['parent_id'] ?? null,
            'assignee_id' => $validated['assignee_id'] ?? null,
            'reporter_id' => $validated['reporter_id'] ?? null,
            'due_date' => $validated['due_date'] ?? null,
            'estimate' => $validated['estimate'] ?? null,
        ]);

        if (! empty($validated['label_ids'])) {
            $issue->labels()->sync($validated['label_ids']);
        }

        $inbox = app(InboxNotificationService::class);
        $actor = $inbox->resolveActor($request, $issue->reporter_id);
        $inbox->recordIssueCreated($issue, $actor);

        return (new IssueDetailResource($this->loadDetailRelations($issue)))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function show(Issue $issue): IssueDetailResource
    {
        return new IssueDetailResource($this->loadDetailRelations($issue));
    }

    public function update(Request $request, Issue $issue): IssueDetailResource
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'status' => ['sometimes', 'required', 'string', Rule::in(IssueStatus::values())],
            'priority' => ['sometimes', 'required', 'string', Rule::in(IssuePriority::values())],
            'parent_id' => ['sometimes', 'nullable', 'integer', 'exists:issues,id'],
            'assignee_id' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
            'reporter_id' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
            'due_date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'estimate' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:100'],
        ]);

        if (array_key_exists('title', $validated)) {
            $validated['title'] = trim($validated['title']);
            if ($validated['title'] === '') {
                throw ValidationException::withMessages([
                    'title' => ['The issue title cannot be empty.'],
                ]);
            }
        }

        if (array_key_exists('parent_id', $validated) && $validated['parent_id'] !== null) {
            if ($issue->wouldCreateParentCycle((int) $validated['parent_id'])) {
                throw ValidationException::withMessages([
                    'parent_id' => ['Cannot assign this parent issue because it creates a circular hierarchy.'],
                ]);
            }
        }

        $before = [
            'assignee_id' => $issue->assignee_id,
            'status' => $issue->status,
            'priority' => $issue->priority,
            'description' => $issue->description,
        ];

        $issue->fill($validated);
        $issue->save();

        $inbox = app(InboxNotificationService::class);
        $actor = $inbox->resolveActor($request);
        $inbox->recordIssueUpdated($issue, $before, $actor);

        return new IssueDetailResource($this->loadDetailRelations($issue));
    }

    public function destroy(Issue $issue): Response
    {
        $issue->delete();

        return response()->noContent();
    }

    private function loadDetailRelations(Issue $issue): Issue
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
