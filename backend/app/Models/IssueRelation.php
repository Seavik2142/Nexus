<?php

namespace App\Models;

use App\Enums\IssueRelationType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['source_issue_id', 'target_issue_id', 'type'])]
class IssueRelation extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => IssueRelationType::class,
        ];
    }

    /**
     * @return BelongsTo<Issue, $this>
     */
    public function sourceIssue(): BelongsTo
    {
        return $this->belongsTo(Issue::class, 'source_issue_id');
    }

    /**
     * @return BelongsTo<Issue, $this>
     */
    public function targetIssue(): BelongsTo
    {
        return $this->belongsTo(Issue::class, 'target_issue_id');
    }
}
