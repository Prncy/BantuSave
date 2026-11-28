<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('loan_repayments', function (Blueprint $table) {
            $table->uuid('id')->primary();

            $table->uuid('loan_id');
            $table->uuid('user_id');
            $table->uuid('group_member_id');

            $table->integer('installment_number')->nullable();
            $table->date('due_date')->nullable();
            $table->timestamp('paid_at')->nullable();

            $table->decimal('expected_principal', 15, 2);
            $table->decimal('expected_interest', 15, 2);
            $table->decimal('expected_total', 15, 2);

            $table->decimal('actual_paid', 15, 2)->default(0);
            $table->decimal('principal_paid', 15, 2)->default(0);
            $table->decimal('interest_paid', 15, 2)->default(0);
            $table->decimal('penalty_paid', 15, 2)->default(0);

            $table->string('status')->default('PENDING');
            $table->string('method')->nullable();
            $table->string('reference_number')->nullable();
            $table->text('notes')->nullable();
            $table->uuid('received_by_id')->nullable();

            $table->uuid('transaction_id')->nullable();

            $table->timestamps();

            $table->foreign('loan_id')->references('id')->on('loans')->onDelete('cascade');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('restrict');
            $table->foreign('received_by_id')->references('id')->on('users')->onDelete('set null');

            $table->index(['loan_id']);
            $table->index(['user_id']);
            $table->index(['status']);
            $table->index(['due_date']);
            $table->index(['created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loan_repayments');
    }
};
