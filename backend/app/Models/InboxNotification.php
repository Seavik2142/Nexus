<?php

namespace App\Models;

use App\Enums\InboxNotificationType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InboxNotification extends Model
{
    protected $fillable = [
        'user_id',
        'actor_id',
        'actor_name',
        'issue_id',
        'type',
        'title',
        'body',
        'is_important',
        'read_at',
        'snoozed_until',
        'archived_at',
    ];

    protected function casts(): array
    {
        return [
            'type' => InboxNotificationType::class,
            'is_important' => 'boolean',
            'read_at' => 'datetime',
            'snoozed_until' => 'datetime',
            'archived_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    public function issue(): BelongsTo
    {
        return $this->belongsTo(Issue::class, 'issue_id');
    }

    /**
     * Active notifications: not archived and not currently snoozed in the future.
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query
            ->whereNull('archived_at')
            ->where(static function (Builder $q): void {
                $q->whereNull('snoozed_until')
                    ->orWhere('snoozed_until', '<=', now());
            });
    }

    public function scopeSnoozed(Builder $query): Builder
    {
        return $query
            ->whereNull('archived_at')
            ->whereNotNull('snoozed_until')
            ->where('snoozed_until', '>', now());
    }

    public function scopeArchived(Builder $query): Builder
    {
        return $query->whereNotNull('archived_at');
    }

    public function scopeUnread(Builder $query): Builder
    {
        return $query->whereNull('read_at');
    }
}
