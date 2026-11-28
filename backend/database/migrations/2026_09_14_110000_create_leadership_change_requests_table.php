<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('leadership_change_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();

            $table->uuid('group_id');
            $table->uuid('current_leader_id');
            $table->uuid('proposed_new_leader_id');
            $table->text('reason');
            $table->uuid('requested_by_id');

            $table->string('status')->default('PENDING');

            $table->text('review_notes')->nullable();
            $table->uuid('reviewed_by_id')->nullable();
            $table->timestamp('reviewed_at')->nullable();

            $table->timestamps();

            $table->foreign('group_id')->references('id')->on('groups')->onDelete('cascade');
            $table->foreign('current_leader_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('proposed_new_leader_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('requested_by_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('reviewed_by_id')->references('id')->on('users')->onDelete('set null');

            $table->index(['group_id']);
            $table->index(['status']);
            $table->index(['requested_by_id']);
            $table->index(['proposed_new_leader_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('leadership_change_requests');
    }
};
