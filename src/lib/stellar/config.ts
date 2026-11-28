import { Networks } from "@stellar/stellar-sdk";

export type StellarNetworkName = "TESTNET";

export const DEFAULT_TEST_AMOUNT = "0.1";

export interface StellarConfig {
  network: StellarNetworkName;
  networkPassphrase: string;
  horizonUrl: string;
  friendbotUrl: string;
  testDestinationAddress: string | null;
  defaultTestAmount: string;
  expertExplorerAccountUrl: (address: string) => string;
  expertExplorerTxUrl: (hash: string) => string;
}

const DEFAULT_HORIZON_URL = "https://horizon-testnet.stellar.org";
const DEFAULT_FRIENDBOT_URL = "https://friendbot.stellar.org";

/**
 * Validates and retrieves the centralized Stellar configuration.
 * Strictly enforces Testnet mode for this phase.
 */
export function getStellarConfig(): StellarConfig {
  const configuredNetwork = (
    process.env.NEXT_PUBLIC_STELLAR_NETWORK || "TESTNET"
  ).toUpperCase();

  // Strict Testnet Enforcement — fail safely if misconfigured; never allow Mainnet
  if (configuredNetwork !== "TESTNET") {
    throw new Error(
      `Invalid Stellar network configuration: "${configuredNetwork}". Only TESTNET is supported in this phase.`
    );
  }

  const horizonUrl =
    process.env.NEXT_PUBLIC_STELLAR_HORIZON_URL || DEFAULT_HORIZON_URL;

  const rawDestination = process.env.NEXT_PUBLIC_STELLAR_TEST_DESTINATION?.trim();
  const testDestinationAddress = rawDestination && rawDestination.length > 0 ? rawDestination : null;

  return {
    network: "TESTNET",
    networkPassphrase: Networks.TESTNET,
    horizonUrl,
    friendbotUrl: DEFAULT_FRIENDBOT_URL,
    testDestinationAddress,
    defaultTestAmount: DEFAULT_TEST_AMOUNT,
    expertExplorerAccountUrl: (address: string) =>
      `https://stellar.expert/explorer/testnet/account/${encodeURIComponent(address)}`,
    expertExplorerTxUrl: (hash: string) =>
      `https://stellar.expert/explorer/testnet/tx/${encodeURIComponent(hash)}`,
  };
}

export const STELLAR_CONFIG = getStellarConfig();
