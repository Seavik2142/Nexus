<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

#[Fillable([
    'user_id',
    'name',
    'token_hash',
    'ip_address',
    'user_agent',
    'last_used_at',
    'expires_at',
    'revoked_at',
])]
#[Hidden(['token_hash'])]
class UserSession extends Model
{
    public const COOKIE_NAME = 'nexus_session';

    public const DEFAULT_TTL_HOURS = 24 * 7;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'last_used_at' => 'datetime',
            'expires_at' => 'datetime',
            'revoked_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public static function hashToken(string $plainToken): string
    {
        return hash('sha256', $plainToken);
    }

    /**
     * Issue a new cryptographically random API session token for a user.
     *
     * @return array{session: self, plain_token: string}
     */
    public static function issueFor(
        User $user,
        string $name = 'web',
        ?string $ipAddress = null,
        ?string $userAgent = null,
        int $ttlHours = self::DEFAULT_TTL_HOURS,
    ): array {
        $plainToken = 'nxs_'.Str::random(48);

        $session = self::query()->create([
            'user_id' => $user->id,
            'name' => Str::limit(trim($name) ?: 'web', 120, ''),
            'token_hash' => self::hashToken($plainToken),
            'ip_address' => $ipAddress,
            'user_agent' => $userAgent ? Str::limit($userAgent, 500, '') : null,
            'last_used_at' => now(),
            'expires_at' => now()->addHours($ttlHours),
        ]);

        return [
            'session' => $session,
            'plain_token' => $plainToken,
        ];
    }

    public static function findActiveByPlainToken(string $plainToken): ?self
    {
        if (! str_starts_with($plainToken, 'nxs_') || strlen($plainToken) < 20) {
            return null;
        }

        return self::query()
            ->active()
            ->with('user')
            ->where('token_hash', self::hashToken($plainToken))
            ->first();
    }

    public function isRevoked(): bool
    {
        return $this->revoked_at !== null;
    }

    public function isExpired(): bool
    {
        return $this->expires_at->isPast();
    }

    public function isActive(): bool
    {
        return ! $this->isRevoked() && ! $this->isExpired();
    }

    public function revoke(): void
    {
        if ($this->revoked_at === null) {
            $this->forceFill(['revoked_at' => now()])->save();
        }
    }

    /**
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query
            ->whereNull('revoked_at')
            ->where('expires_at', '>', now());
    }
}
