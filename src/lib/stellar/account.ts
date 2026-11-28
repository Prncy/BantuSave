import { Horizon } from "@stellar/stellar-sdk";
import { STELLAR_CONFIG } from "./config";
import { isValidStellarAddress } from "./network";

export interface StellarAccountBalance {
  assetType: string;
  assetCode?: string;
  assetIssuer?: string;
  balance: string;
}

export interface StellarAccountInfo {
  publicKey: string;
  exists: boolean;
  xlmBalance: string;
  allBalances: StellarAccountBalance[];
  sequenceNumber?: string;
  subentryCount?: number;
  lastModifiedLedger?: number;
  error?: string;
}

/**
 * Loads account state directly from Stellar Testnet Horizon.
 * Strictly avoids fabricating any balance.
 */
export async function fetchStellarAccount(
  publicKey: string
): Promise<StellarAccountInfo> {
  const trimmedKey = (publicKey || "").trim();

  if (!isValidStellarAddress(trimmedKey)) {
    return {
      publicKey: trimmedKey,
      exists: false,
      xlmBalance: "0.0000000",
      allBalances: [],
      error: "Invalid Stellar public address format.",
    };
  }

  const server = new Horizon.Server(STELLAR_CONFIG.horizonUrl);

  try {
    const account = await server.loadAccount(trimmedKey);

    let xlmBalance = "0.0000000";
    const balances: StellarAccountBalance[] = [];

    for (const b of account.balances) {
      if (b.asset_type === "native") {
        xlmBalance = b.balance;
      }
      balances.push({
        assetType: b.asset_type,
        assetCode: "asset_code" in b ? b.asset_code : undefined,
        assetIssuer: "asset_issuer" in b ? b.asset_issuer : undefined,
        balance: b.balance,
      });
    }

    return {
      publicKey: trimmedKey,
      exists: true,
      xlmBalance,
      allBalances: balances,
      sequenceNumber: account.sequenceNumber(),
      subentryCount: account.subentry_count,
      lastModifiedLedger: account.last_modified_ledger,
    };
  } catch (err: unknown) {
    // Horizon returns 404 (NotFoundError) when an account has not yet received its initial funding
    const isNotFound =
      Boolean(
        err &&
          typeof err === "object" &&
          "response" in err &&
          (err as { response?: { status?: number } }).response?.status === 404
      ) ||
      (err instanceof Error &&
        (err.name === "NotFoundError" ||
          err.message.includes("404") ||
          err.message.toLowerCase().includes("not found")));

    if (isNotFound) {
      return {
        publicKey: trimmedKey,
        exists: false,
        xlmBalance: "0.0000000",
        allBalances: [],
        error:
          "Account not found on Stellar Testnet. This account is currently unfunded.",
      };
    }

    const message =
      err instanceof Error
        ? err.message
        : "Unable to reach Stellar Testnet Horizon server.";

    return {
      publicKey: trimmedKey,
      exists: false,
      xlmBalance: "0.0000000",
      allBalances: [],
      error: `Network error: ${message}`,
    };
  }
}
