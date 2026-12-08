<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('pickup_vehicles')) {
            return;
        }

        Schema::create('pickup_vehicles', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('event_year')->default(2026)->index();
            $table->string('code', 30);
            $table->string('name', 120);
            $table->foreignId('pj_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('driver_name', 120)->nullable();
            $table->string('driver_phone', 30)->nullable();
            $table->string('vehicle_plate', 30)->nullable();
            $table->string('status', 30)->default('planned')->index();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['event_year', 'code', 'deleted_at'], 'pv_year_code_deleted_unique');
            $table->index(['pj_user_id', 'event_year']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pickup_vehicles');
    }
};
