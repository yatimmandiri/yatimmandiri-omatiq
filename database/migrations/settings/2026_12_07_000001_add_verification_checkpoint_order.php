<?php

use Spatie\LaravelSettings\Migrations\SettingsMigration;

return new class extends SettingsMigration
{
    public function up(): void
    {
        if (! $this->migrator->exists('verification.checkpoint_order')) {
            $this->migrator->add('verification.checkpoint_order', []);
        }
    }
};
