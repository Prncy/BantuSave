<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->timestamp('timestamp')->useCurrent();

            $table->uuid('actor_id')->nullable();
            $table->string('actor_type')->nullable();

            $table->uuid('group_id')->nullable();
            $table->uuid('loan_id')->nullable();
            $table->uuid('user_id')->nullable();

            $table->string('action');
            $table->string('entity_type');
            $table->uuid('entity_id')->nullable();
            $table->string('field_name')->nullable();
            $table->string('old_value', 4000)->nullable();
            $table->string('new_value', 4000)->nullable();

            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent')->nullable();
            $table->json('metadata')->nullable();

            $table->foreign('user_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('actor_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('group_id')->references('id')->on('groups')->onDelete('set null');
            $table->foreign('loan_id')->references('id')->on('loans')->onDelete('set null');

            $table->index(['actor_id']);
            $table->index(['group_id']);
            $table->index(['user_id']);
            $table->index(['entity_type', 'entity_id']);
            $table->index(['action']);
            $table->index(['timestamp']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
    }
};
