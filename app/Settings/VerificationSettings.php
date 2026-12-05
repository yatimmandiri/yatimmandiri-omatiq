<?php

namespace App\Settings;

use Spatie\LaravelSettings\Settings;

class VerificationSettings extends Settings
{
    /**
     * Pos/Gate kustom yang dibagikan ke seluruh akun Verifikator.
     */
    public array $custom_checkpoints = [];

    public static function group(): string
    {
        return 'verification';
    }
}
