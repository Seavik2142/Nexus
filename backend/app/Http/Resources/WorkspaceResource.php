<?php

namespace App\Http\Resources;

use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Workspace */
class WorkspaceResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $role = null;
        $membership = $request->attributes->get('workspace_membership');
        if ($membership instanceof WorkspaceMember && $membership->workspace_id === $this->id) {
            $role = $membership->role->value;
        } elseif ($this->pivot?->role !== null) {
            $role = (string) $this->pivot->role;
        } elseif ($request->user() instanceof User) {
            $role = $this->roleFor($request->user())?->value;
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'owner_id' => $this->owner_id,
            'owner' => $this->whenLoaded('owner', fn () => $this->owner ? new UserResource($this->owner) : null),
            'role' => $role,
            'members_count' => $this->whenCounted('memberships'),
            'issues_count' => $this->whenCounted('issues'),
            'members' => WorkspaceMemberResource::collection($this->whenLoaded('memberships')),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
