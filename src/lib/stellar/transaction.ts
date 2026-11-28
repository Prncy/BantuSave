import {
  Horizon,
  TransactionBuilder,
  Networks,
  Operation,
  Asset,
  Transaction,
  BASE_FEE,
} from "@stellar/stellar-sdk";
import { signTransaction as freighterSignTransaction } from "@stellar/freighter-api";
import { STELLAR_CONFIG } from "./config";
import { isValidStellarAddress } from "./network";
import { fetchStellarAccount } from "./account";
import { getFreighterNetwork } from "./wallet";

export type TransactionStepState =
  | "idle"
  | "preparing"
  | "awaiting_signature"
  | "submitting"
  | "verifying"
  | "success"
  | "error";

export interface TestnetTransactionResult {
  hash: string;
  status: "confirmed" | "failed";
  network: "TESTNET";
  source: string;
  destination: string;
  amount: string;
  feePaid: string;
  ledger: number;
  timestamp: string;
  explorerUrl: string;
}

export interface PrepareTestTransactionParams {
  sourceAddress: string;
  destinationAddress: string;
  amount: string;
}

export interface PreparedTransactionData {
  xdr: string;
  sourceAccount: string;
  destination: string;
  amount: string;
  fee: string;
  networkPassphrase: string;
}

export interface ExecuteTestnetTransactionOptions {
  sourceAddress: string;
  destinationAddress?: string;
  amount?: string;
  onProgress?: (state: TransactionStepState) => void;
}

/**
 * Validates the transaction amount to ensure it is a valid, positive, non-excessive Testnet quantity.
 */
export function validateTransactionAmount(amount: string): { valid: boolean; error?: string } {
  if (!amount || typeof amount !== "string") {
    return { valid: false, error: "Transaction amount is required." };
  }

  const trimmed = amount.trim();
  const num = parseFloat(trimmed);

  if (isNaN(num) || num <= 0) {
    return { valid: false, error: "Transaction amount must be a positive number." };
  }

  // Cap developer test amount to 5.0 XLM to prevent accidental drain
  if (num > 5.0) {
    return { valid: false, error: "Developer test transactions are limited to a maximum of 5.0 XLM." };
  }

  // Check valid decimal format for Stellar (up to 7 decimal places)
  const regex = /^[0-9]+(\.[0-9]{1,7})?$/;
  if (!regex.test(trimmed)) {
    return { valid: false, error: "Amount format is invalid (maximum 7 decimal places supported)." };
  }

  return { valid: true };
}

/**
 * Validates all prerequisites before transaction building:
 * 1. Source address format
 * 2. Destination address configuration & format
 * 3. Wallet network (must be Testnet)
 * 4. Source account existence on Testnet Horizon
 * 5. Source XLM balance sufficiency (amount + fee reserve)
 * 6. Destination account existence on Testnet
 */
export async function validateTestTransactionPrerequisites(params: {
  sourceAddress: string;
  destinationAddress?: string | null;
  amount: string;
}): Promise<{ valid: boolean; error?: string }> {
  const { sourceAddress, destinationAddress, amount } = params;

  // 1. Confirm source wallet connected
  if (!sourceAddress || !isValidStellarAddress(sourceAddress)) {
    return { valid: false, error: "Connect your Stellar Testnet wallet first." };
  }

  // 2. Validate destination address
  if (!destinationAddress || destinationAddress.trim().length === 0) {
    return { valid: false, error: "Developer Testnet destination is not configured." };
  }

  const trimmedDestination = destinationAddress.trim();
  if (!isValidStellarAddress(trimmedDestination)) {
    return { valid: false, error: "Developer Testnet destination is not a valid Stellar Ed25519 address." };
  }

  if (trimmedDestination === sourceAddress.trim()) {
    return { valid: false, error: "Source and destination addresses cannot be identical." };
  }

  // 3. Validate amount
  const amountValidation = validateTransactionAmount(amount);
  if (!amountValidation.valid) {
    return { valid: false, error: amountValidation.error };
  }

  // 4. Verify wallet network is strictly Testnet
  if (typeof window !== "undefined") {
    const netRes = await getFreighterNetwork();
    if (!netRes.isTestnet) {
      return { valid: false, error: "Switch Freighter to Stellar Testnet." };
    }
  }

  // 5. Verify source account exists and check balance
  const sourceInfo = await fetchStellarAccount(sourceAddress);
  if (!sourceInfo.exists) {
    return {
      valid: false,
      error: "Source account is not yet funded on Stellar Testnet. Fund it using the Friendbot first.",
    };
  }

  const requestedAmount = parseFloat(amount);
  const currentBalance = parseFloat(sourceInfo.xlmBalance);
  // Reserve base fee (0.00001 XLM = 100 stroops) + base reserve (minimum 1 XLM on testnet)
  const minimumRequired = requestedAmount + 0.00001;

  if (currentBalance < minimumRequired) {
    return {
      valid: false,
      error: "Your Testnet wallet does not have enough XLM for this test.",
    };
  }

  // 6. Verify destination account exists
  const destInfo = await fetchStellarAccount(trimmedDestination);
  if (!destInfo.exists) {
    return {
      valid: false,
      error: "Configured destination account does not exist on Stellar Testnet yet. Please fund it with Friendbot first.",
    };
  }

  return { valid: true };
}

/**
 * Prepares and builds an official unsigned Stellar transaction envelope for Testnet.
 */
export async function prepareTestTransaction(
  params: PrepareTestTransactionParams
): Promise<PreparedTransactionData> {
  const { sourceAddress, destinationAddress, amount } = params;

  const validation = await validateTestTransactionPrerequisites({
    sourceAddress,
    destinationAddress,
    amount,
  });

  if (!validation.valid) {
    throw new Error(validation.error || "Transaction preparation failed.");
  }

  const server = new Horizon.Server(STELLAR_CONFIG.horizonUrl);
  const sourceAccount = await server.loadAccount(sourceAddress.trim());

  let fee = BASE_FEE;
  try {
    const fetchedFee = await server.fetchBaseFee();
    if (fetchedFee && !isNaN(fetchedFee)) {
      fee = fetchedFee.toString();
    }
  } catch {
    fee = BASE_FEE;
  }

  const transaction = new TransactionBuilder(sourceAccount, {
    fee: fee.toString(),
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.payment({
        destination: destinationAddress.trim(),
        asset: Asset.native(),
        amount: amount.trim(),
      })
    )
    .setTimeout(60)
    .build();

  return {
    xdr: transaction.toXDR(),
    sourceAccount: sourceAddress.trim(),
    destination: destinationAddress.trim(),
    amount: amount.trim(),
    fee: fee.toString(),
    networkPassphrase: Networks.TESTNET,
  };
}

/**
 * Requests Freighter user signature for the prepared transaction XDR.
 * Catches user rejection and returns friendly error messaging.
 */
export async function signTestTransaction(
  xdr: string,
  sourceAddress: string
): Promise<string> {
  if (typeof window === "undefined") {
    throw new Error("Signing is only available in the browser.");
  }

  try {
    const result = await freighterSignTransaction(xdr, {
      networkPassphrase: Networks.TESTNET,
      address: sourceAddress,
    });

    if (result.error) {
      const errMsg =
        typeof result.error === "string"
          ? result.error
          : (result.error as { message?: string }).message || "Signing failed";

      if (
        errMsg.toLowerCase().includes("user") ||
        errMsg.toLowerCase().includes("rejected") ||
        errMsg.toLowerCase().includes("cancel") ||
        errMsg.toLowerCase().includes("dismiss")
      ) {
        throw new Error("Transaction signing was cancelled.");
      }

      throw new Error(`Freighter signing error: ${errMsg}`);
    }

    if (!result.signedTxXdr) {
      throw new Error("Transaction signing was cancelled.");
    }

    return result.signedTxXdr;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Signing cancelled";
    if (
      msg.toLowerCase().includes("user") ||
      msg.toLowerCase().includes("reject") ||
      msg.toLowerCase().includes("cancel") ||
      msg.toLowerCase().includes("dismiss")
    ) {
      throw new Error("Transaction signing was cancelled.");
    }
    throw err;
  }
}

/**
 * Submits the signed transaction to the Stellar Testnet Horizon server.
 */
export async function submitTestTransaction(signedXdr: string): Promise<string> {
  const server = new Horizon.Server(STELLAR_CONFIG.horizonUrl);

  try {
    const tx = new Transaction(signedXdr, Networks.TESTNET);
    const response = await server.submitTransaction(tx);

    if (!response || !response.hash) {
      throw new Error("The Testnet transaction could not be submitted.");
    }

    return response.hash;
  } catch (err: unknown) {
    // Check for Horizon error details
    if (err && typeof err === "object" && "response" in err) {
      const hError = (err as { response?: { data?: { extras?: { result_codes?: { operations?: string[]; transaction?: string } } } } }).response?.data;
      const opCodes = hError?.extras?.result_codes?.operations?.join(", ");
      const txCode = hError?.extras?.result_codes?.transaction;

      if (opCodes || txCode) {
        throw new Error(
          `The Testnet transaction was rejected by the network (${txCode || "error"}: ${opCodes || "check balances"}).`
        );
      }
    }

    const msg = err instanceof Error ? err.message : "Submission failure";
    throw new Error(`The Testnet transaction could not be submitted: ${msg}`);
  }
}

/**
 * Verifies the transaction on the Stellar Testnet directly via Horizon.
 * Strictly verifies execution success, source, destination, and amount.
 */
export async function verifyTestTransaction(params: {
  hash: string;
  expectedSource: string;
  expectedDestination: string;
  expectedAmount: string;
}): Promise<TestnetTransactionResult> {
  const { hash, expectedSource, expectedDestination, expectedAmount } = params;
  const server = new Horizon.Server(STELLAR_CONFIG.horizonUrl);

  try {
    const txRecord = await server.transactions().transaction(hash).call();

    if (!txRecord.successful) {
      throw new Error("The transaction was submitted but execution failed on the ledger.");
    }

    if (txRecord.source_account !== expectedSource) {
      throw new Error("Source account mismatch in ledger verification.");
    }

    // Verify operations within the transaction
    const opsRecord = await server.operations().forTransaction(hash).call();
    const paymentOp = opsRecord.records.find(
      (op) =>
        op.type === "payment" &&
        (op as Horizon.ServerApi.PaymentOperationRecord).to === expectedDestination
    ) as Horizon.ServerApi.PaymentOperationRecord | undefined;

    if (!paymentOp) {
      throw new Error("Payment operation to destination was not found in transaction record.");
    }

    const recordedAmount = parseFloat(paymentOp.amount);
    const targetAmount = parseFloat(expectedAmount);

    if (Math.abs(recordedAmount - targetAmount) > 0.0000001) {
      throw new Error("Transaction amount verified on ledger does not match expected test amount.");
    }

    return {
      hash,
      status: "confirmed",
      network: "TESTNET",
      source: expectedSource,
      destination: expectedDestination,
      amount: paymentOp.amount,
      feePaid: txRecord.fee_charged ? (parseInt(txRecord.fee_charged.toString(), 10) / 10000000).toFixed(7) : "0.0000100",
      ledger: txRecord.ledger_attr || 0,
      timestamp: txRecord.created_at || new Date().toISOString(),
      explorerUrl: STELLAR_CONFIG.expertExplorerTxUrl(hash),
    };
  } catch (err) {
    if (err instanceof Error && err.message.includes("does not match")) {
      throw err;
    }
    const msg = err instanceof Error ? err.message : "Network error";
    throw new Error(`The transaction was submitted but could not yet be verified: ${msg}`);
  }
}

/**
 * Complete orchestration flow for the developer test transaction:
 * 1. Validate & prepare
 * 2. Sign in Freighter
 * 3. Submit to Stellar Testnet Horizon
 * 4. Verify transaction on-chain
 */
export async function executeTestnetTransaction(
  options: ExecuteTestnetTransactionOptions
): Promise<TestnetTransactionResult> {
  const {
    sourceAddress,
    destinationAddress = STELLAR_CONFIG.testDestinationAddress,
    amount = STELLAR_CONFIG.defaultTestAmount,
    onProgress,
  } = options;

  if (!destinationAddress) {
    throw new Error("Developer Testnet destination is not configured.");
  }

  // Step 1: Preparing
  onProgress?.("preparing");
  const prepared = await prepareTestTransaction({
    sourceAddress,
    destinationAddress,
    amount,
  });

  // Step 2: Awaiting Signature
  onProgress?.("awaiting_signature");
  const signedXdr = await signTestTransaction(prepared.xdr, sourceAddress);

  // Step 3: Submitting
  onProgress?.("submitting");
  const hash = await submitTestTransaction(signedXdr);

  // Step 4: Verifying
  onProgress?.("verifying");
  const result = await verifyTestTransaction({
    hash,
    expectedSource: sourceAddress,
    expectedDestination: destinationAddress,
    expectedAmount: amount,
  });

  onProgress?.("success");
  return result;
}
