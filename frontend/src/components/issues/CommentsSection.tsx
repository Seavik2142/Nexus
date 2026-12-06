"use client";

import { useState } from "react";
import {
  CommentIcon,
  EditIcon,
  SpinnerIcon,
  TrashIcon,
} from "@/components/icons/IssueIcons";
import { EmptyState, ErrorBanner, SectionSkeleton } from "@/components/ui/StateViews";
import { getErrorMessage, getFieldErrors, issuesApi } from "@/lib/api";
import { formatRelativeTime, getInitials } from "@/lib/issue-meta";
import type { IssueComment, TeamMember } from "@/types/issue";

interface CommentsSectionProps {
  issueId: number;
  comments: IssueComment[];
  users: TeamMember[];
  loading?: boolean;
  onCommentsChange: (comments: IssueComment[]) => void;
}

export function CommentsSection({
  issueId,
  comments,
  users,
  loading = false,
  onCommentsChange,
}: CommentsSectionProps) {
  const [draft, setDraft] = useState("");
  const [selectedAuthorId, setSelectedAuthorId] = useState<string>(
    users[0] ? String(users[0].id) : "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [composerError, setComposerError] = useState<{
    message: string;
    details: string[];
  } | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editBody, setEditBody] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [busyCommentId, setBusyCommentId] = useState<number | null>(null);
  const [itemError, setItemError] = useState<{
    message: string;
    details: string[];
  } | null>(null);

  const effectiveAuthorId =
    selectedAuthorId || (users[0] ? String(users[0].id) : "");

  async function submitNewComment() {
    const trimmed = draft.trim();
    if (!trimmed) {
      setComposerError({
        message: "Please write a comment before posting.",
        details: [],
      });
      return;
    }

    setComposerError(null);
    setSubmitting(true);
    try {
      const created = await issuesApi.createComment(issueId, {
        body: trimmed,
        author_id: effectiveAuthorId ? Number(effectiveAuthorId) : null,
      });
      onCommentsChange([...comments, created]);
      setDraft("");
    } catch (err) {
      setComposerError({
        message: getErrorMessage(err),
        details: getFieldErrors(err),
      });
    } finally {
      setSubmitting(false);
    }
  }

  function handleComposerKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (!submitting) {
        void submitNewComment();
      }
    }
  }

  async function handleSaveEdit(commentId: number) {
    const trimmed = editBody.trim();
    if (!trimmed) {
      setItemError({ message: "Comment cannot be empty.", details: [] });
      return;
    }

    setItemError(null);
    setBusyCommentId(commentId);
    try {
      const updated = await issuesApi.updateComment(issueId, commentId, trimmed);
      onCommentsChange(
        comments.map((item) => (item.id === commentId ? updated : item)),
      );
      setEditingId(null);
      setEditBody("");
    } catch (err) {
      setItemError({
        message: getErrorMessage(err),
        details: getFieldErrors(err),
      });
    } finally {
      setBusyCommentId(null);
    }
  }

  async function handleDeleteComment(commentId: number) {
    setItemError(null);
    setBusyCommentId(commentId);
    try {
      await issuesApi.deleteComment(issueId, commentId);
      onCommentsChange(comments.filter((item) => item.id !== commentId));
      setConfirmDeleteId(null);
    } catch (err) {
      setItemError({
        message: getErrorMessage(err),
        details: getFieldErrors(err),
      });
    } finally {
      setBusyCommentId(null);
    }
  }

  return (
    <section className="space-y-4 border-t border-white/[0.07] pt-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="flex items-center gap-1.5 text-[13px] font-medium text-[#F7F8F8]">
            <CommentIcon className="h-4 w-4 text-[#8A8F98]" />
            Activity &amp; Comments
          </h3>
          {comments.length > 0 && (
            <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-[#9BA1A6]">
              {comments.length}
            </span>
          )}
        </div>
      </div>

      {itemError && (
        <ErrorBanner
          compact
          message={itemError.message}
          details={itemError.details}
          onDismiss={() => setItemError(null)}
        />
      )}

      {loading ? (
        <SectionSkeleton rows={3} />
      ) : comments.length === 0 ? (
        <EmptyState
          compact
          icon={<CommentIcon className="h-4 w-4" />}
          title="No comments yet"
          description="Share context, review notes, or implementation decisions below."
        />
      ) : (
        <div className="space-y-2.5">
          {comments.map((comment) => {
            const isEditing = editingId === comment.id;
            const isConfirmingDelete = confirmDeleteId === comment.id;
            const isBusy = busyCommentId === comment.id;

            return (
              <article
                key={comment.id}
                className="rounded-lg border border-white/[0.07] bg-[#101114] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#5E6AD2]/25 text-[10px] font-semibold text-[#B4BDFF]">
                      {getInitials(comment.author_name)}
                    </span>
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-xs font-medium text-[#F7F8F8]">
                        {comment.author_name}
                      </span>
                      <span className="text-[11px] text-[#62666D]">
                        {formatRelativeTime(comment.created_at)}
                      </span>
                      {comment.edited_at && (
                        <span className="text-[11px] italic text-[#62666D]">
                          (edited)
                        </span>
                      )}
                    </div>
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1">
                      {isConfirmingDelete ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteComment(comment.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-medium text-white transition hover:bg-rose-500 disabled:opacity-60"
                          >
                            {isBusy && <SpinnerIcon className="h-3 w-3" />}
                            Delete
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-md px-2 py-0.5 text-[11px] text-[#8A8F98] transition hover:bg-white/[0.06]"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(comment.id);
                              setEditBody(comment.body);
                              setConfirmDeleteId(null);
                              setItemError(null);
                            }}
                            aria-label="Edit comment"
                            className="rounded p-1 text-[#62666D] transition hover:bg-white/[0.06] hover:text-white"
                          >
                            <EditIcon />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(comment.id);
                              setItemError(null);
                            }}
                            aria-label="Delete comment"
                            className="rounded p-1 text-[#62666D] transition hover:bg-rose-500/15 hover:text-rose-400"
                          >
                            <TrashIcon />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-2.5 space-y-2 pl-8">
                    <textarea
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      rows={3}
                      autoFocus
                      className="w-full rounded-md border border-[#5E6AD2] bg-[#0B0C0E] px-3 py-2 text-sm text-[#F7F8F8] focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setEditingId(null);
                          setEditBody("");
                        }}
                        className="rounded-md px-2.5 py-1 text-xs text-[#8A8F98] transition hover:bg-white/[0.06]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveEdit(comment.id)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3 py-1 text-xs font-medium text-white transition hover:bg-[#6E7BF2] disabled:opacity-60"
                      >
                        {isBusy && <SpinnerIcon className="h-3.5 w-3.5" />}
                        Save changes
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 whitespace-pre-wrap pl-8 text-sm leading-6 text-[#B4BCC8]">
                    {comment.body}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitNewComment();
        }}
        className="rounded-xl border border-white/[0.09] bg-[#101114] p-3 focus-within:border-[#5E6AD2]"
      >
        {composerError && (
          <div className="mb-2.5">
            <ErrorBanner
              compact
              message={composerError.message}
              details={composerError.details}
              onDismiss={() => setComposerError(null)}
            />
          </div>
        )}

        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleComposerKeyDown}
          rows={3}
          placeholder="Leave a comment... (⌘/Ctrl + Enter to post)"
          className="w-full resize-y bg-transparent text-sm text-[#F7F8F8] placeholder:text-[#62666D] focus:outline-none"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
          <div className="flex items-center gap-2 text-xs text-[#62666D]">
            <span>Posting as</span>
            <select
              value={effectiveAuthorId}
              onChange={(e) => setSelectedAuthorId(e.target.value)}
              aria-label="Comment author"
              className="rounded-md border border-white/[0.09] bg-[#16181D] px-2 py-1 text-xs font-medium text-[#D0D6E0] focus:border-[#5E6AD2] focus:outline-none"
            >
              {users.length === 0 ? (
                <option value="">Workspace Member</option>
              ) : (
                users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting || !draft.trim()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#6E7BF2] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting && <SpinnerIcon className="h-3.5 w-3.5" />}
            Comment
          </button>
        </div>
      </form>
    </section>
  );
}
