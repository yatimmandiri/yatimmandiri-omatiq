<?php

use Spatie\LaravelSettings\Migrations\SettingsMigration;

return new class extends SettingsMigration
{
    public function up(): void
    {
        if (! $this->migrator->exists('verification.deleted_default_checkpoints')) {
            $this->migrator->add('verification.deleted_default_checkpoints', []);
        }
    }
};
