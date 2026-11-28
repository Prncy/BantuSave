<?php

namespace App\Enums;

enum TransactionType: string
{
    case CONTRIBUTION = 'CONTRIBUTION';
    case LOAN_DISBURSEMENT = 'LOAN_DISBURSEMENT';
    case LOAN_REPAYMENT = 'LOAN_REPAYMENT';
    case WITHDRAWAL = 'WITHDRAWAL';
    case DIVIDEND = 'DIVIDEND';
    case FEE = 'FEE';
    case TRANSFER_IN = 'TRANSFER_IN';
    case TRANSFER_OUT = 'TRANSFER_OUT';
    case ADJUSTMENT = 'ADJUSTMENT';
    case OTHER = 'OTHER';
}
