<?php

namespace App\Http\Resources;

use App\Models\InboxNotification;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin InboxNotification */
class InboxNotificationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $isSnoozed = $this->snoozed_until !== null && $this->snoozed_until->isFuture();

        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'title' => $this->title,
            'body' => $this->body,
            'actor_id' => $this->actor_id,
            'actor_name' => $this->actor?->name ?? $this->actor_name,
            'actor' => $this->whenLoaded('actor', fn () => $this->actor ? new UserResource($this->actor) : null),
            'issue_id' => $this->issue_id,
            'issue' => $this->whenLoaded('issue', fn () => $this->issue ? new IssueSummaryResource($this->issue) : null),
            'is_important' => (bool) $this->is_important,
            'is_read' => $this->read_at !== null,
            'is_snoozed' => $isSnoozed,
            'is_archived' => $this->archived_at !== null,
            'read_at' => $this->read_at?->toISOString(),
            'snoozed_until' => $this->snoozed_until?->toISOString(),
            'archived_at' => $this->archived_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
