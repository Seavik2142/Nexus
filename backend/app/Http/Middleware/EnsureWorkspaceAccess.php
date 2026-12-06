<?php

namespace App\Http\Middleware;

use App\Enums\WorkspaceRole;
use App\Models\User;
use App\Models\Workspace;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureWorkspaceAccess
{
    public function handle(Request $request, Closure $next, string $minimumRole = 'viewer'): Response
    {
        $user = $request->user();
        $workspace = $request->route('workspace');

        if (! $user instanceof User) {
            return response()->json([
                'message' => 'Authentication required.',
                'code' => 'unauthenticated',
            ], Response::HTTP_UNAUTHORIZED);
        }

        if (! $workspace instanceof Workspace) {
            return response()->json([
                'message' => 'Workspace not found.',
                'code' => 'workspace_not_found',
            ], Response::HTTP_NOT_FOUND);
        }

        $membership = $workspace->membershipFor($user);
        if ($membership === null) {
            return response()->json([
                'message' => 'You do not have access to this workspace.',
                'code' => 'workspace_forbidden',
            ], Response::HTTP_FORBIDDEN);
        }

        $requiredRole = WorkspaceRole::from($minimumRole);
        if (! $membership->role->atLeast($requiredRole)) {
            return response()->json([
                'message' => 'Insufficient workspace permissions for this action.',
                'code' => 'insufficient_workspace_role',
            ], Response::HTTP_FORBIDDEN);
        }

        $request->attributes->set('workspace_membership', $membership);

        return $next($request);
    }
}
