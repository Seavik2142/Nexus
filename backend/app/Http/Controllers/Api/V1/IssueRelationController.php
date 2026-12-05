<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\IssueRelationType;
use App\Http\Controllers\Controller;
use App\Models\Issue;
use App\Models\IssueRelation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class IssueRelationController extends Controller
{
    public function index(Issue $issue): JsonResponse
    {
        $issue->load(['outgoingRelations.targetIssue', 'incomingRelations.sourceIssue']);

        return response()->json([
            'data' => $issue->normalizedRelations()->all(),
        ]);
    }

    public function store(Request $request, Issue $issue): JsonResponse
    {
        $validated = $request->validate([
            'target_issue_id' => ['required', 'integer', 'exists:issues,id'],
            'type' => ['required', 'string', Rule::in(IssueRelationType::values())],
        ]);

        $targetId = (int) $validated['target_issue_id'];
        $type = IssueRelationType::from($validated['type']);

        if ($targetId === $issue->id) {
            throw ValidationException::withMessages([
                'target_issue_id' => ['An issue cannot be linked to itself.'],
            ]);
        }

        $duplicateExists = IssueRelation::query()
            ->where(static function ($q) use ($issue, $targetId, $type): void {
                $q->where('source_issue_id', $issue->id)
                    ->where('target_issue_id', $targetId)
                    ->where('type', $type->value);
            })
            ->orWhere(static function ($q) use ($issue, $targetId, $type): void {
                $q->where('source_issue_id', $targetId)
                    ->where('target_issue_id', $issue->id)
                    ->where('type', $type->inverse()->value);
            })
            ->exists();

        if ($duplicateExists) {
            throw ValidationException::withMessages([
                'target_issue_id' => ['This relation already exists between the selected issues.'],
            ]);
        }

        $relation = IssueRelation::query()->create([
            'source_issue_id' => $issue->id,
            'target_issue_id' => $targetId,
            'type' => $type,
        ]);

        $relation->load('targetIssue');
        $issue->touch();

        return response()->json([
            'data' => [
                'id' => $relation->id,
                'type' => $relation->type->value,
                'direction' => 'outgoing',
                'created_at' => $relation->created_at?->toISOString(),
                'issue' => [
                    'id' => $relation->targetIssue->id,
                    'key' => $relation->targetIssue->key,
                    'title' => $relation->targetIssue->title,
                    'status' => $relation->targetIssue->status->value,
                    'priority' => $relation->targetIssue->priority->value,
                ],
            ],
        ], Response::HTTP_CREATED);
    }

    public function destroy(Issue $issue, IssueRelation $relation): Response
    {
        $belongsToIssue = $relation->source_issue_id === $issue->id
            || $relation->target_issue_id === $issue->id;

        abort_unless($belongsToIssue, Response::HTTP_NOT_FOUND);

        $relation->delete();
        $issue->touch();

        return response()->noContent();
    }
}
