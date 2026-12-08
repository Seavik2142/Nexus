<?php

namespace App\Enums;

enum InboxNotificationType: string
{
    case Mention = 'mention';
    case Comment = 'comment';
    case Assignment = 'assignment';
    case Activity = 'activity';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
