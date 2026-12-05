<?php

namespace App\Http\Resources;

use App\Enums\IssueStatus;
use App\Models\Issue;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Issue */
class IssueDetailResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $subIssues = $this->relationLoaded('subIssues') ? $this->subIssues : collect();
        $completedSubIssues = $subIssues->filter(
            static fn (Issue $sub): bool => $sub->status === IssueStatus::Done
        )->count();

        $relations = $this->normalizedRelations();

        return [
            'id' => $this->id,
            'key' => $this->key,
            'title' => $this->title,
            'description' => $this->description,
            'status' => $this->status->value,
            'priority' => $this->priority->value,
            'parent_id' => $this->parent_id,
            'parent' => $this->parent ? [
                'id' => $this->parent->id,
                'key' => $this->parent->key,
                'title' => $this->parent->title,
                'status' => $this->parent->status->value,
            ] : null,
            'assignee_id' => $this->assignee_id,
            'assignee' => $this->assignee ? new UserResource($this->assignee) : null,
            'reporter_id' => $this->reporter_id,
            'reporter' => $this->reporter ? new UserResource($this->reporter) : null,
            'due_date' => $this->due_date?->format('Y-m-d'),
            'estimate' => $this->estimate,
            'labels' => LabelResource::collection($this->labels),
            'comments' => IssueCommentResource::collection($this->comments),
            'relations' => $relations->all(),
            'sub_issues' => $subIssues->map(static fn (Issue $sub): array => [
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
            ])->values()->all(),
            'sub_issues_progress' => [
                'total' => $subIssues->count(),
                'completed' => $completedSubIssues,
            ],
            'comments_count' => $this->comments->count(),
            'sub_issues_count' => $subIssues->count(),
            'completed_sub_issues_count' => $completedSubIssues,
            'relations_count' => $relations->count(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
