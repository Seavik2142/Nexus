<?php

namespace App\Http\Resources;

use App\Models\Issue;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Issue */
class IssueSummaryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $relationsCount = ($this->outgoing_relations_count ?? 0) + ($this->incoming_relations_count ?? 0);

        return [
            'id' => $this->id,
            'key' => $this->key,
            'title' => $this->title,
            'status' => $this->status->value,
            'priority' => $this->priority->value,
            'parent_id' => $this->parent_id,
            'parent' => $this->whenLoaded('parent', fn () => $this->parent ? [
                'id' => $this->parent->id,
                'key' => $this->parent->key,
                'title' => $this->parent->title,
                'status' => $this->parent->status->value,
            ] : null),
            'assignee_id' => $this->assignee_id,
            'assignee' => $this->whenLoaded('assignee', fn () => $this->assignee ? new UserResource($this->assignee) : null),
            'reporter_id' => $this->reporter_id,
            'due_date' => $this->due_date?->format('Y-m-d'),
            'estimate' => $this->estimate,
            'labels' => LabelResource::collection($this->whenLoaded('labels')),
            'comments_count' => (int) ($this->comments_count ?? 0),
            'sub_issues_count' => (int) ($this->sub_issues_count ?? 0),
            'completed_sub_issues_count' => (int) ($this->completed_sub_issues_count ?? 0),
            'relations_count' => (int) $relationsCount,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
