<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('group_members', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('user_id');
            $table->uuid('group_id');

            $table->string('role_in_group')->default('MEMBER');
            $table->string('status')->default('PENDING');

            $table->date('join_date')->nullable();
            $table->decimal('membership_fee', 15, 2)->default(0);
            $table->integer('shares_owned')->default(0);
            $table->decimal('total_contributed', 15, 2)->default(0);
            $table->decimal('total_withdrawn', 15, 2)->default(0);

            $table->timestamp('approved_at')->nullable();
            $table->uuid('approved_by_id')->nullable();

            $table->timestamps();

            $table->unique(['user_id', 'group_id']);
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('group_id')->references('id')->on('groups')->onDelete('cascade');
            $table->foreign('approved_by_id')->references('id')->on('users')->onDelete('set null');

            $table->index(['user_id']);
            $table->index(['group_id']);
            $table->index(['role_in_group']);
            $table->index(['status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('group_members');
    }
};
