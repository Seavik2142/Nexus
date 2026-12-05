<?php

namespace App\Http\Resources;

use App\Models\IssueComment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin IssueComment */
class IssueCommentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'issue_id' => $this->issue_id,
            'author_id' => $this->author_id,
            'author_name' => $this->author?->name ?? $this->author_name,
            'author' => $this->whenLoaded('author', fn () => $this->author ? new UserResource($this->author) : null),
            'body' => $this->body,
            'edited_at' => $this->edited_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
