<?php

namespace App\Models;

use App\Enums\IssuePriority;
use App\Enums\IssueStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;

#[Fillable([
    'workspace_id',
    'key',
    'title',
    'description',
    'status',
    'priority',
    'parent_id',
    'assignee_id',
    'reporter_id',
    'due_date',
    'estimate',
])]
class Issue extends Model
{
    protected static function booted(): void
    {
        static::creating(function (Issue $issue): void {
            if (blank($issue->key)) {
                $issue->key = self::generateNextKey();
            }
        });
    }

    /**
     * Resolve route binding by numeric ID or issue key (e.g., NEX-1).
     */
    public function resolveRouteBinding($value, $field = null): ?Model
    {
        if ($field !== null) {
            return $this->where($field, $value)->first();
        }

        if (is_numeric($value)) {
            return $this->whereKey((int) $value)->first();
        }

        return $this->where('key', strtoupper((string) $value))->first();
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => IssueStatus::class,
            'priority' => IssuePriority::class,
            'due_date' => 'date:Y-m-d',
            'estimate' => 'integer',
        ];
    }

    public static function generateNextKey(): string
    {
        $maxNumber = self::query()
            ->where('key', 'like', 'NEX-%')
            ->pluck('key')
            ->map(static fn (string $key): int => (int) str_replace('NEX-', '', $key))
            ->max() ?? 0;

        $candidate = $maxNumber + 1;

        while (self::query()->where('key', "NEX-{$candidate}")->exists()) {
            $candidate++;
        }

        return "NEX-{$candidate}";
    }

    public function wouldCreateParentCycle(int $candidateParentId): bool
    {
        if ($candidateParentId === $this->id) {
            return true;
        }

        $visited = [$this->id => true];
        $currentId = $candidateParentId;

        while ($currentId !== null) {
            if (isset($visited[$currentId])) {
                return true;
            }

            $visited[$currentId] = true;
            $currentId = self::query()->whereKey($currentId)->value('parent_id');
        }

        return false;
    }

    /**
     * @return BelongsTo<Workspace, $this>
     */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    /**
     * @return BelongsTo<Issue, $this>
     */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    /**
     * @return HasMany<Issue, $this>
     */
    public function subIssues(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id')->orderBy('id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assignee_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }

    /**
     * @return BelongsToMany<Label, $this>
     */
    public function labels(): BelongsToMany
    {
        return $this->belongsToMany(Label::class, 'issue_label')
            ->withTimestamps()
            ->orderBy('name');
    }

    /**
     * @return HasMany<IssueComment, $this>
     */
    public function comments(): HasMany
    {
        return $this->hasMany(IssueComment::class)->orderBy('created_at')->orderBy('id');
    }

    /**
     * @return HasMany<IssueRelation, $this>
     */
    public function outgoingRelations(): HasMany
    {
        return $this->hasMany(IssueRelation::class, 'source_issue_id');
    }

    /**
     * @return HasMany<IssueRelation, $this>
     */
    public function incomingRelations(): HasMany
    {
        return $this->hasMany(IssueRelation::class, 'target_issue_id');
    }

    /**
     * Normalize outgoing and incoming relations from this issue's perspective.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function normalizedRelations(): Collection
    {
        $outgoing = $this->outgoingRelations
            ->filter(static fn (IssueRelation $relation): bool => $relation->targetIssue !== null)
            ->map(static fn (IssueRelation $relation): array => [
                'id' => $relation->id,
                'type' => $relation->type->value,
                'direction' => 'outgoing',
                'created_at' => $relation->created_at?->toISOString(),
                'issue' => [
                    'id' => $relation->targetIssue->id,
                    'key' => $relation->targetIssue->key,
                    'title' => $relation->targetIssue->title,
                    'status' => $relation->targetIssue->status->value,
                    'priority' => $relation->targetIssue->priority->value,
                ],
            ]);

        $incoming = $this->incomingRelations
            ->filter(static fn (IssueRelation $relation): bool => $relation->sourceIssue !== null)
            ->map(static fn (IssueRelation $relation): array => [
                'id' => $relation->id,
                'type' => $relation->type->inverse()->value,
                'direction' => 'incoming',
                'created_at' => $relation->created_at?->toISOString(),
                'issue' => [
                    'id' => $relation->sourceIssue->id,
                    'key' => $relation->sourceIssue->key,
                    'title' => $relation->sourceIssue->title,
                    'status' => $relation->sourceIssue->status->value,
                    'priority' => $relation->sourceIssue->priority->value,
                ],
            ]);

        return $outgoing->concat($incoming)->sortBy('id')->values();
    }
}
