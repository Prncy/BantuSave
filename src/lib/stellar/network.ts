import { StrKey, Networks } from "@stellar/stellar-sdk";

export function isTestnetPassphrase(passphrase: string): boolean {
  return passphrase === Networks.TESTNET;
}

export function isTestnetNetworkName(network: string): boolean {
  const normalized = network.trim().toUpperCase();
  return (
    normalized === "TESTNET" ||
    normalized === "TEST SDF NETWORK ; SEPTEMBER 2015"
  );
}

/**
 * Validates whether the given string is a valid Stellar Ed25519 public key (G...).
 */
export function isValidStellarAddress(
  address: string | null | undefined
): boolean {
  if (!address || typeof address !== "string") {
    return false;
  }
  return StrKey.isValidEd25519PublicKey(address.trim());
}

/**
 * Formats a Stellar public address into standard truncated display form:
 * e.g. "GABC...XYZ9"
 */
export function formatStellarAddress(
  address: string | null | undefined,
  chars = 4
): string {
  if (!address) return "";
  const trimmed = address.trim();
  if (trimmed.length <= chars * 2 + 3) return trimmed;
  return `${trimmed.slice(0, chars)}...${trimmed.slice(-chars)}`;
}
