import {
  isConnected as freighterIsConnected,
  requestAccess as freighterRequestAccess,
  getAddress as freighterGetAddress,
  getNetworkDetails as freighterGetNetworkDetails,
} from "@stellar/freighter-api";
import { Networks } from "@stellar/stellar-sdk";
import { isValidStellarAddress, isTestnetPassphrase } from "./network";

export interface WalletConnectionResult {
  success: boolean;
  publicKey?: string;
  network?: string;
  networkPassphrase?: string;
  error?: string;
}

export interface WalletNetworkResult {
  network: string;
  networkPassphrase?: string;
  isTestnet: boolean;
  error?: string;
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

/**
 * Checks whether the Freighter browser extension is installed and accessible.
 * Safe to call during SSR (returns false).
 */
export async function isFreighterAvailable(): Promise<boolean> {
  if (!isBrowser()) {
    return false;
  }

  try {
    const res = await freighterIsConnected();
    if (res.error) {
      return false;
    }
    return Boolean(res.isConnected);
  } catch {
    return false;
  }
}

/**
 * Reads the active network configuration from Freighter.
 */
export async function getFreighterNetwork(): Promise<WalletNetworkResult> {
  if (!isBrowser()) {
    return {
      network: "UNKNOWN",
      isTestnet: false,
      error: "Browser environment required.",
    };
  }

  try {
    const details = await freighterGetNetworkDetails();
    if (details.error) {
      return {
        network: "UNKNOWN",
        isTestnet: false,
        error: "Unable to retrieve network details from Freighter.",
      };
    }

    const isTestnet =
      isTestnetPassphrase(details.networkPassphrase) ||
      details.network?.toUpperCase() === "TESTNET";

    return {
      network: details.network || "TESTNET",
      networkPassphrase: details.networkPassphrase,
      isTestnet,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network query failed";
    return {
      network: "UNKNOWN",
      isTestnet: false,
      error: `Failed to query Freighter network: ${msg}`,
    };
  }
}

/**
 * Requests user approval to connect to Freighter and retrieves their public address.
 * Enforces that the wallet is configured to Stellar Testnet.
 */
export async function connectFreighter(): Promise<WalletConnectionResult> {
  if (!isBrowser()) {
    return {
      success: false,
      error: "Wallet interaction is only available in the browser.",
    };
  }

  // 1. Verify extension presence
  const available = await isFreighterAvailable();
  if (!available) {
    return {
      success: false,
      error:
        "Freighter is not available. Install the Freighter wallet extension to use Stellar Testnet.",
    };
  }

  // 2. Request user authorization
  try {
    const accessRes = await freighterRequestAccess();

    if (accessRes.error || !accessRes.address) {
      return {
        success: false,
        error:
          "Wallet connection request was rejected or dismissed by user.",
      };
    }

    const address = accessRes.address.trim();

    // 3. Validate public key format
    if (!isValidStellarAddress(address)) {
      return {
        success: false,
        error: "Invalid Stellar public address format returned by wallet.",
      };
    }

    // 4. Verify wallet network is set to Testnet
    const networkRes = await getFreighterNetwork();
    if (!networkRes.isTestnet) {
      return {
        success: false,
        publicKey: address,
        network: networkRes.network,
        networkPassphrase: networkRes.networkPassphrase,
        error: `Freighter is currently set to ${networkRes.network}. Please switch your Freighter wallet to Stellar Testnet in extension settings.`,
      };
    }

    return {
      success: true,
      publicKey: address,
      network: "TESTNET",
      networkPassphrase: Networks.TESTNET,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Connection failed";
    return {
      success: false,
      error: `Freighter connection error: ${msg}`,
    };
  }
}

/**
 * Retrieves the currently active public address from Freighter without prompting for new access.
 */
export async function getFreighterAddress(): Promise<string | null> {
  if (!isBrowser()) {
    return null;
  }

  try {
    const res = await freighterGetAddress();
    if (res.error || !res.address) {
      return null;
    }
    return isValidStellarAddress(res.address) ? res.address.trim() : null;
  } catch {
    return null;
  }
}
