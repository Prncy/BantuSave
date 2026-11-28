<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('group_rules', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('group_id');
            $table->string('rule_type');
            $table->string('rule_key');
            $table->string('rule_value');
            $table->text('description')->nullable();
            $table->timestamp('effective_from')->nullable();
            $table->timestamp('effective_to')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->foreign('group_id')->references('id')->on('groups')->onDelete('cascade');

            $table->unique(['group_id', 'rule_key']);
            $table->index(['group_id']);
            $table->index(['rule_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('group_rules');
    }
};
