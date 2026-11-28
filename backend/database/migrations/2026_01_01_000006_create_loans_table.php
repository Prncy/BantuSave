<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('loans', function (Blueprint $table) {
            $table->uuid('id')->primary();

            $table->uuid('group_id');
            $table->uuid('group_member_id');
            $table->uuid('user_id');
            $table->uuid('cycle_id')->nullable();

            $table->string('loan_number')->unique();

            $table->decimal('principal_amount', 15, 2);
            $table->decimal('interest_rate', 5, 2);
            $table->string('interest_type')->default('SIMPLE');
            $table->integer('loan_term_months');
            $table->decimal('total_repayable', 15, 2);
            $table->decimal('total_paid', 15, 2)->default(0);
            $table->decimal('outstanding_balance', 15, 2)->default(0);

            $table->string('status')->default('PENDING_APPROVAL');
            $table->text('purpose')->nullable();
            $table->text('security_provided')->nullable();
            $table->string('repayment_frequency')->default('MONTHLY');

            $table->timestamp('applied_at')->useCurrent();
            $table->timestamp('approved_at')->nullable();
            $table->uuid('approved_by_id')->nullable();
            $table->timestamp('disbursed_at')->nullable();
            $table->date('expected_first_payment_date')->nullable();
            $table->date('expected_maturity_date')->nullable();
            $table->timestamp('fully_paid_at')->nullable();

            $table->uuid('disbursement_transaction_id')->nullable();

            $table->timestamps();

            $table->foreign('group_id')->references('id')->on('groups')->onDelete('restrict');
            $table->foreign('group_member_id')->references('id')->on('group_members')->onDelete('restrict');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('restrict');
            $table->foreign('cycle_id')->references('id')->on('savings_cycles')->onDelete('set null');
            $table->foreign('approved_by_id')->references('id')->on('users')->onDelete('set null');

            $table->index(['group_id']);
            $table->index(['group_member_id']);
            $table->index(['user_id']);
            $table->index(['status']);
            $table->index(['applied_at']);
            $table->index(['disbursed_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loans');
    }
};
