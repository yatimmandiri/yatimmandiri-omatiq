<?php

namespace App\Settings;

use Spatie\LaravelSettings\Settings;

class VerificationSettings extends Settings
{
    /**
     * Pos/Gate kustom yang dibagikan ke seluruh akun Verifikator.
     */
    public array $custom_checkpoints = [];

    /**
     * Urutan dinamis key Pos/Gate.
     *
     * @var array<int, string>
     */
    public array $checkpoint_order = [];

    /**
     * Key Pos/Gate bawaan yang telah dihapus oleh Administrator.
     *
     * @var array<int, string>
     */
    public array $deleted_default_checkpoints = [];

    public static function group(): string
    {
        return 'verification';
    }
}
