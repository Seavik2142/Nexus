<?php

namespace App\Enums;

enum IssueRelationType: string
{
    case Blocks = 'blocks';
    case BlockedBy = 'blocked_by';
    case RelatesTo = 'relates_to';
    case Duplicates = 'duplicates';
    case DuplicatedBy = 'duplicated_by';

    public function inverse(): self
    {
        return match ($this) {
            self::Blocks => self::BlockedBy,
            self::BlockedBy => self::Blocks,
            self::Duplicates => self::DuplicatedBy,
            self::DuplicatedBy => self::Duplicates,
            self::RelatesTo => self::RelatesTo,
        };
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
