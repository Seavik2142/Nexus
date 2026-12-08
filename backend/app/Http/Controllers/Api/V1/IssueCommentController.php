<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\IssueCommentResource;
use App\Models\Issue;
use App\Models\IssueComment;
use App\Models\User;
use App\Services\InboxNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

class IssueCommentController extends Controller
{
    public function index(Issue $issue): AnonymousResourceCollection
    {
        return IssueCommentResource::collection(
            $issue->comments()->with('author')->get()
        );
    }

    public function store(Request $request, Issue $issue): JsonResponse
    {
        $validated = $request->validate([
            'body' => ['required', 'string', 'max:10000'],
            'author_id' => ['nullable', 'integer', 'exists:users,id'],
            'author_name' => ['nullable', 'string', 'max:120'],
        ]);

        $body = trim($validated['body']);
        if ($body === '') {
            throw ValidationException::withMessages([
                'body' => ['Comment body cannot be empty.'],
            ]);
        }

        $author = isset($validated['author_id']) ? User::query()->find($validated['author_id']) : null;
        $authorName = filled($validated['author_name'] ?? null)
            ? trim((string) $validated['author_name'])
            : ($author?->name ?? 'Workspace Member');

        $comment = $issue->comments()->create([
            'author_id' => $author?->id,
            'author_name' => $authorName,
            'body' => $body,
        ]);

        $comment->load('author');
        $issue->touch();

        $inbox = app(InboxNotificationService::class);
        $actor = $inbox->resolveActor($request, $author?->id);
        $inbox->recordComment($issue, $comment, $actor);

        return (new IssueCommentResource($comment))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function update(Request $request, Issue $issue, IssueComment $comment): IssueCommentResource
    {
        abort_unless($comment->issue_id === $issue->id, Response::HTTP_NOT_FOUND);

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:10000'],
        ]);

        $body = trim($validated['body']);
        if ($body === '') {
            throw ValidationException::withMessages([
                'body' => ['Comment body cannot be empty.'],
            ]);
        }

        $comment->update([
            'body' => $body,
            'edited_at' => now(),
        ]);

        $comment->load('author');
        $issue->touch();

        return new IssueCommentResource($comment);
    }

    public function destroy(Issue $issue, IssueComment $comment): Response
    {
        abort_unless($comment->issue_id === $issue->id, Response::HTTP_NOT_FOUND);

        $comment->delete();
        $issue->touch();

        return response()->noContent();
    }
}
