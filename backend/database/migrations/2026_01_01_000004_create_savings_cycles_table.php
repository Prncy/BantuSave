<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('savings_cycles', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('group_id');
            $table->integer('cycle_number');
            $table->string('name')->nullable();
            $table->text('description')->nullable();
            $table->string('status')->default('NOT_STARTED');

            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();

            $table->decimal('contribution_amount', 15, 2);
            $table->string('contribution_frequency');

            $table->decimal('total_expected_amount', 15, 2)->default(0);
            $table->decimal('total_collected_amount', 15, 2)->default(0);

            $table->json('rotation_order')->nullable();

            $table->timestamp('completed_at')->nullable();

            $table->timestamps();

            $table->unique(['group_id', 'cycle_number']);
            $table->foreign('group_id')->references('id')->on('groups')->onDelete('cascade');

            $table->index(['group_id']);
            $table->index(['status']);
            $table->index(['start_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('savings_cycles');
    }
};
