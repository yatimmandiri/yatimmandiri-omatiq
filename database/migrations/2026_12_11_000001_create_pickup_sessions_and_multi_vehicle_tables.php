<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('pickup_manifests')) {
            $indexes = collect(Schema::getIndexes('pickup_manifests'))
                ->pluck('name')
                ->all();

            Schema::table('pickup_manifests', function (Blueprint $table) use ($indexes) {
                if (! in_array('pm_vehicle_target_unique', $indexes, true)) {
                    $table->unique(['pickup_vehicle_id', 'target_type', 'target_id'], 'pm_vehicle_target_unique');
                }

                if (! in_array('pm_year_target_index', $indexes, true)) {
                    $table->index(['event_year', 'target_type', 'target_id'], 'pm_year_target_index');
                }

                if (in_array('pm_year_target_unique', $indexes, true)) {
                    $table->dropUnique('pm_year_target_unique');
                }
            });
        }

        if (! Schema::hasTable('pickup_sessions')) {
            Schema::create('pickup_sessions', function (Blueprint $table) {
                $table->id();
                $table->unsignedSmallInteger('event_year')->default(2026)->index();
                $table->foreignId('pickup_vehicle_id')->constrained('pickup_vehicles')->cascadeOnDelete();
                $table->date('session_date')->index();
                $table->unsignedSmallInteger('session_number')->default(1);
                $table->string('route_label', 160);
                $table->string('status', 30)->default('active')->index();
                $table->timestamp('started_at')->nullable();
                $table->foreignId('started_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('completed_at')->nullable();
                $table->foreignId('completed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->unsignedInteger('total_count')->default(0);
                $table->unsignedInteger('boarded_count')->default(0);
                $table->unsignedInteger('self_departure_count')->default(0);
                $table->unsignedInteger('pending_count')->default(0);
                $table->decimal('completion_rate', 5, 2)->default(0);
                $table->text('notes')->nullable();
                $table->timestamps();

                $table->unique(['pickup_vehicle_id', 'session_date', 'session_number'], 'ps_vehicle_date_num_unique');
                $table->index(['pickup_vehicle_id', 'status'], 'ps_vehicle_status_idx');
                $table->index(['event_year', 'session_date', 'status'], 'ps_year_date_status_idx');
            });
        }

        if (! Schema::hasTable('pickup_session_items')) {
            Schema::create('pickup_session_items', function (Blueprint $table) {
                $table->id();
                $table->foreignId('pickup_session_id')->constrained('pickup_sessions')->cascadeOnDelete();
                $table->foreignId('pickup_manifest_id')->nullable()->constrained('pickup_manifests')->nullOnDelete();
                $table->string('target_type', 30);
                $table->unsignedBigInteger('target_id');
                $table->string('origin_branch', 120)->nullable()->index();
                $table->string('passenger_code', 60);
                $table->string('passenger_name', 160);
                $table->string('role_badge', 40);
                $table->string('meta', 255)->nullable();
                $table->string('emergency_phone', 40)->nullable();
                $table->string('status', 30)->default('pending')->index();
                $table->timestamp('checked_in_at')->nullable();
                $table->foreignId('checked_in_by')->nullable()->constrained('users')->nullOnDelete();
                $table->text('notes')->nullable();
                $table->timestamps();

                $table->unique(['pickup_session_id', 'target_type', 'target_id'], 'psi_session_target_unique');
                $table->index(['pickup_session_id', 'status'], 'psi_session_status_idx');
                $table->index(['pickup_manifest_id'], 'psi_manifest_idx');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('pickup_session_items');
        Schema::dropIfExists('pickup_sessions');

        if (Schema::hasTable('pickup_manifests')) {
            $indexes = collect(Schema::getIndexes('pickup_manifests'))
                ->pluck('name')
                ->all();

            Schema::table('pickup_manifests', function (Blueprint $table) use ($indexes) {
                if (in_array('pm_vehicle_target_unique', $indexes, true)) {
                    $table->dropUnique('pm_vehicle_target_unique');
                }

                if (in_array('pm_year_target_index', $indexes, true)) {
                    $table->dropIndex('pm_year_target_index');
                }
            });
        }
    }
};
