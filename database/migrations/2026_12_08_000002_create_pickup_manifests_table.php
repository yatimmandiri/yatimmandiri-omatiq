<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('pickup_manifests')) {
            return;
        }

        Schema::create('pickup_manifests', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('event_year')->default(2026)->index();
            $table->foreignId('pickup_vehicle_id')->constrained('pickup_vehicles')->cascadeOnDelete();
            $table->string('target_type', 30);
            $table->unsignedBigInteger('target_id');
            $table->string('origin_branch', 120)->nullable()->index();
            $table->string('status', 30)->default('pending')->index();
            $table->timestamp('checked_in_at')->nullable()->index();
            $table->foreignId('checked_in_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->foreignId('added_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['event_year', 'target_type', 'target_id'], 'pm_year_target_unique');
            $table->index(['pickup_vehicle_id', 'status'], 'pm_vehicle_status_index');
            $table->index(['target_type', 'target_id'], 'pm_target_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pickup_manifests');
    }
};
