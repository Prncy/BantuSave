<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('transactions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('transaction_number')->unique();
            $table->timestamp('transaction_date')->useCurrent();
            $table->timestamp('value_date')->nullable();

            $table->string('type');
            $table->string('status')->default('PENDING');

            $table->uuid('group_id')->nullable();
            $table->uuid('user_id')->nullable();

            $table->string('debit_account')->nullable();
            $table->string('credit_account')->nullable();

            $table->decimal('amount', 15, 2);
            $table->string('currency')->default('ZMW');
            $table->decimal('exchange_rate', 15, 6)->nullable();

            $table->string('reference_number')->nullable();
            $table->string('external_reference')->nullable();
            $table->string('counterparty')->nullable();
            $table->text('description')->nullable();
            $table->text('notes')->nullable();

            // Stellar / Blockchain fields (Future Phase)
            $table->string('stellar_transaction_hash')->nullable();
            $table->string('stellar_network')->nullable();
            $table->string('stellar_asset')->nullable();
            $table->string('stellar_from_address')->nullable();
            $table->string('stellar_to_address')->nullable();
            $table->string('blockchain_status')->nullable();
            $table->timestamp('blockchain_confirmed_at')->nullable();

            $table->uuid('contribution_id')->nullable()->unique();
            $table->uuid('loan_disbursement_id')->nullable()->unique();
            $table->uuid('loan_repayment_id')->nullable()->unique();

            $table->uuid('posted_by_id')->nullable();
            $table->timestamp('posted_at')->nullable();
            $table->uuid('approved_by_id')->nullable();
            $table->timestamp('approved_at')->nullable();

            $table->timestamps();

            $table->foreign('group_id')->references('id')->on('groups')->onDelete('set null');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('posted_by_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('approved_by_id')->references('id')->on('users')->onDelete('set null');

            $table->index(['transaction_number']);
            $table->index(['type']);
            $table->index(['status']);
            $table->index(['group_id']);
            $table->index(['user_id']);
            $table->index(['transaction_date']);
            $table->index(['created_at']);
            $table->index(['stellar_transaction_hash']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('transactions');
    }
};
