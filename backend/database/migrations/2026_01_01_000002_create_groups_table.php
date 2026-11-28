<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('groups', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('group_code')->unique();
            $table->integer('member_count')->default(0);
            $table->integer('max_members')->nullable();

            $table->string('status')->default('PENDING_APPROVAL');

            $table->string('location')->nullable();
            $table->string('province')->nullable();
            $table->string('meeting_day')->nullable();
            $table->string('meeting_time')->nullable();
            $table->string('meeting_location')->nullable();

            $table->decimal('contribution_amount', 15, 2)->nullable();
            $table->string('contribution_frequency')->nullable();
            $table->decimal('savings_goal_amount', 15, 2)->nullable();

            $table->decimal('current_savings', 15, 2)->default(0);
            $table->decimal('total_loans_outstanding', 15, 2)->default(0);
            $table->decimal('cash_on_hand', 15, 2)->default(0);

            $table->uuid('created_by_id');
            $table->timestamp('approved_at')->nullable();
            $table->uuid('approved_by_id')->nullable();

            $table->timestamps();

            $table->foreign('created_by_id')->references('id')->on('users')->onDelete('restrict');
            $table->foreign('approved_by_id')->references('id')->on('users')->onDelete('set null');

            $table->index(['name']);
            $table->index(['group_code']);
            $table->index(['status']);
            $table->index(['province']);
            $table->index(['created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('groups');
    }
};
