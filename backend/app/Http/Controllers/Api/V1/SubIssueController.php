<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\IssuePriority;
use App\Enums\IssueStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\LabelResource;
use App\Models\Issue;
use App\Services\InboxNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SubIssueController extends Controller
{
    public function index(Issue $issue): JsonResponse
    {
        $subIssues = $issue->subIssues()->with(['assignee', 'labels'])->get();
        $completed = $subIssues->filter(static fn (Issue $sub): bool => $sub->status === IssueStatus::Done)->count();

        return response()->json([
            'data' => $subIssues->map(fn (Issue $sub): array => $this->formatSubIssue($sub))->values()->all(),
            'meta' => [
                'total' => $subIssues->count(),
                'completed' => $completed,
            ],
        ]);
    }

    public function store(Request $request, Issue $issue): JsonResponse
    {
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
                'title' => ['Sub-issue title cannot be empty.'],
            ]);
        }

        $subIssue = Issue::query()->create([
            'title' => $title,
            'description' => $validated['description'] ?? null,
            'status' => $validated['status'] ?? IssueStatus::Todo->value,
            'priority' => $validated['priority'] ?? IssuePriority::Medium->value,
            'parent_id' => $issue->id,
            'assignee_id' => $validated['assignee_id'] ?? null,
            'due_date' => $validated['due_date'] ?? null,
            'estimate' => $validated['estimate'] ?? null,
        ]);

        $subIssue->load(['assignee', 'labels']);
        $issue->touch();

        $inbox = app(InboxNotificationService::class);
        $actor = $inbox->resolveActor($request);
        $inbox->recordSubIssueCreated($issue, $subIssue, $actor);

        return response()->json([
            'data' => $this->formatSubIssue($subIssue),
        ], Response::HTTP_CREATED);
    }

    public function attach(Request $request, Issue $issue): JsonResponse
    {
        $validated = $request->validate([
            'child_issue_id' => ['required', 'integer', 'exists:issues,id'],
        ]);

        $child = Issue::query()->findOrFail((int) $validated['child_issue_id']);

        if ($child->wouldCreateParentCycle($issue->id)) {
            throw ValidationException::withMessages([
                'child_issue_id' => ['Cannot link this sub-issue because it would create a circular hierarchy.'],
            ]);
        }

        $child->update(['parent_id' => $issue->id]);
        $child->load(['assignee', 'labels']);
        $issue->touch();

        return response()->json([
            'data' => $this->formatSubIssue($child),
        ]);
    }

    public function detach(Issue $issue, Issue $subIssue): Response
    {
        abort_unless($subIssue->parent_id === $issue->id, Response::HTTP_NOT_FOUND);

        $subIssue->update(['parent_id' => null]);
        $issue->touch();

        return response()->noContent();
    }

    /**
     * @return array<string, mixed>
     */
    private function formatSubIssue(Issue $sub): array
    {
        return [
            'id' => $sub->id,
            'key' => $sub->key,
            'title' => $sub->title,
            'status' => $sub->status->value,
            'priority' => $sub->priority->value,
            'assignee_id' => $sub->assignee_id,
            'assignee' => $sub->assignee ? [
                'id' => $sub->assignee->id,
                'name' => $sub->assignee->name,
                'email' => $sub->assignee->email,
            ] : null,
            'labels' => LabelResource::collection($sub->labels)->resolve(),
            'due_date' => $sub->due_date?->format('Y-m-d'),
            'estimate' => $sub->estimate,
        ];
    }
}
