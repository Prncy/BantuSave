<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contributions', function (Blueprint $table) {
            $table->uuid('id')->primary();

            $table->uuid('group_member_id');
            $table->uuid('savings_cycle_id')->nullable();
            $table->uuid('user_id');
            $table->uuid('group_id');

            $table->integer('contribution_number')->nullable();
            $table->date('period_start_date')->nullable();
            $table->date('period_end_date')->nullable();
            $table->date('due_date')->nullable();

            $table->decimal('expected_amount', 15, 2);
            $table->decimal('actual_amount', 15, 2)->default(0);
            $table->decimal('outstanding_amount', 15, 2)->default(0);

            $table->string('status')->default('PENDING');
            $table->string('method')->nullable();
            $table->string('reference_number')->nullable();
            $table->text('notes')->nullable();

            $table->timestamp('paid_at')->nullable();
            $table->uuid('received_by_id')->nullable();

            $table->timestamps();

            $table->foreign('group_member_id')->references('id')->on('group_members')->onDelete('restrict');
            $table->foreign('savings_cycle_id')->references('id')->on('savings_cycles')->onDelete('set null');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('restrict');
            $table->foreign('group_id')->references('id')->on('groups')->onDelete('restrict');
            $table->foreign('received_by_id')->references('id')->on('users')->onDelete('set null');

            $table->index(['group_member_id']);
            $table->index(['savings_cycle_id']);
            $table->index(['user_id']);
            $table->index(['group_id']);
            $table->index(['status']);
            $table->index(['due_date']);
            $table->index(['created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contributions');
    }
};
