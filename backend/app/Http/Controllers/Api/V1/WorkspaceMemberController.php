<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\WorkspaceRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\WorkspaceMemberResource;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class WorkspaceMemberController extends Controller
{
    public function index(Workspace $workspace): AnonymousResourceCollection
    {
        return WorkspaceMemberResource::collection(
            $workspace->memberships()->with('user')->get()
        );
    }

    public function store(Request $request, Workspace $workspace): JsonResponse
    {
        /** @var WorkspaceMember $actorMembership */
        $actorMembership = $request->attributes->get('workspace_membership');

        $validated = $request->validate([
            'email' => ['required', 'string', 'email', 'exists:users,email'],
            'role' => ['sometimes', 'string', Rule::in(WorkspaceRole::values())],
        ]);

        $targetRole = WorkspaceRole::from($validated['role'] ?? WorkspaceRole::Member->value);
        if ($targetRole === WorkspaceRole::Owner && $actorMembership->role !== WorkspaceRole::Owner) {
            return response()->json([
                'message' => 'Only a workspace owner can assign the owner role.',
                'code' => 'insufficient_workspace_role',
            ], Response::HTTP_FORBIDDEN);
        }

        $targetUser = User::query()
            ->where('email', strtolower(trim($validated['email'])))
            ->firstOrFail();

        $alreadyMember = $workspace->memberships()->where('user_id', $targetUser->id)->exists();
        if ($alreadyMember) {
            throw ValidationException::withMessages([
                'email' => ['This user is already a member of the workspace.'],
            ]);
        }

        $member = WorkspaceMember::query()->create([
            'workspace_id' => $workspace->id,
            'user_id' => $targetUser->id,
            'role' => $targetRole,
        ]);

        $member->load('user');

        return (new WorkspaceMemberResource($member))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function update(Request $request, Workspace $workspace, WorkspaceMember $member): WorkspaceMemberResource|JsonResponse
    {
        abort_unless($member->workspace_id === $workspace->id, Response::HTTP_NOT_FOUND);

        /** @var WorkspaceMember $actorMembership */
        $actorMembership = $request->attributes->get('workspace_membership');

        $validated = $request->validate([
            'role' => ['required', 'string', Rule::in(WorkspaceRole::values())],
        ]);

        $newRole = WorkspaceRole::from($validated['role']);

        if (
            ($member->role === WorkspaceRole::Owner || $newRole === WorkspaceRole::Owner)
            && $actorMembership->role !== WorkspaceRole::Owner
        ) {
            return response()->json([
                'message' => 'Only a workspace owner can modify owner roles.',
                'code' => 'insufficient_workspace_role',
            ], Response::HTTP_FORBIDDEN);
        }

        if ($member->role === WorkspaceRole::Owner && $newRole !== WorkspaceRole::Owner) {
            $ownerCount = $workspace->memberships()->where('role', WorkspaceRole::Owner->value)->count();
            if ($ownerCount <= 1) {
                throw ValidationException::withMessages([
                    'role' => ['Workspace must retain at least one owner.'],
                ]);
            }
        }

        $member->update(['role' => $newRole]);
        $member->load('user');

        return new WorkspaceMemberResource($member);
    }

    public function destroy(Request $request, Workspace $workspace, WorkspaceMember $member): Response|JsonResponse
    {
        abort_unless($member->workspace_id === $workspace->id, Response::HTTP_NOT_FOUND);

        /** @var WorkspaceMember $actorMembership */
        $actorMembership = $request->attributes->get('workspace_membership');

        $isSelf = $actorMembership->user_id === $member->user_id;

        if (! $isSelf && ! $actorMembership->role->canManageWorkspace()) {
            return response()->json([
                'message' => 'Insufficient workspace permissions to remove other members.',
                'code' => 'insufficient_workspace_role',
            ], Response::HTTP_FORBIDDEN);
        }

        if (! $isSelf && $member->role === WorkspaceRole::Owner && $actorMembership->role !== WorkspaceRole::Owner) {
            return response()->json([
                'message' => 'Only a workspace owner can remove another owner.',
                'code' => 'insufficient_workspace_role',
            ], Response::HTTP_FORBIDDEN);
        }

        if ($member->role === WorkspaceRole::Owner) {
            $ownerCount = $workspace->memberships()->where('role', WorkspaceRole::Owner->value)->count();
            if ($ownerCount <= 1) {
                throw ValidationException::withMessages([
                    'member' => ['Cannot remove the sole workspace owner.'],
                ]);
            }
        }

        $member->delete();

        return response()->noContent();
    }
}
