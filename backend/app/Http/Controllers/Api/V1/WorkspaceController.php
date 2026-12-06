<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\WorkspaceRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\WorkspaceResource;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class WorkspaceController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        /** @var User $user */
        $user = $request->user();

        $workspaces = $user->workspaces()
            ->with('owner')
            ->withCount(['memberships', 'issues'])
            ->orderBy('workspaces.name')
            ->get();

        return WorkspaceResource::collection($workspaces);
    }

    public function store(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['sometimes', 'nullable', 'string', 'max:120', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'unique:workspaces,slug'],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        $name = trim($validated['name']);
        if ($name === '') {
            throw ValidationException::withMessages([
                'name' => ['Workspace name cannot be empty.'],
            ]);
        }

        $workspace = DB::transaction(static function () use ($user, $name, $validated): Workspace {
            $workspace = Workspace::query()->create([
                'name' => $name,
                'slug' => isset($validated['slug']) && $validated['slug'] !== ''
                    ? strtolower($validated['slug'])
                    : Workspace::generateUniqueSlug($name),
                'description' => isset($validated['description']) ? trim($validated['description']) : null,
                'owner_id' => $user->id,
            ]);

            WorkspaceMember::query()->create([
                'workspace_id' => $workspace->id,
                'user_id' => $user->id,
                'role' => WorkspaceRole::Owner,
            ]);

            return $workspace;
        });

        $workspace->load(['owner', 'memberships.user'])->loadCount(['memberships', 'issues']);

        return (new WorkspaceResource($workspace))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function show(Workspace $workspace): WorkspaceResource
    {
        $workspace->load(['owner', 'memberships.user'])->loadCount(['memberships', 'issues']);

        return new WorkspaceResource($workspace);
    }

    public function update(Request $request, Workspace $workspace): WorkspaceResource
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'slug' => [
                'sometimes',
                'required',
                'string',
                'max:120',
                'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                Rule::unique('workspaces', 'slug')->ignore($workspace->id),
            ],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        if (array_key_exists('name', $validated)) {
            $validated['name'] = trim($validated['name']);
            if ($validated['name'] === '') {
                throw ValidationException::withMessages([
                    'name' => ['Workspace name cannot be empty.'],
                ]);
            }
        }

        $workspace->fill($validated)->save();
        $workspace->load(['owner', 'memberships.user'])->loadCount(['memberships', 'issues']);

        return new WorkspaceResource($workspace);
    }

    public function destroy(Workspace $workspace): Response
    {
        $workspace->delete();

        return response()->noContent();
    }
}
