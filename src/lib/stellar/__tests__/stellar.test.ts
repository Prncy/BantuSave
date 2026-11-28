import assert from "node:assert/strict";
import {
  getStellarConfig,
  STELLAR_CONFIG,
  isValidStellarAddress,
  formatStellarAddress,
  isTestnetPassphrase,
  isTestnetNetworkName,
  isFreighterAvailable,
  connectFreighter,
  getFreighterNetwork,
  fetchStellarAccount,
  validateTransactionAmount,
  validateTestTransactionPrerequisites,
  prepareTestTransaction,
  signTestTransaction,
  submitTestTransaction,
  verifyTestTransaction,
} from "../index";
import { Networks, Keypair, Horizon } from "@stellar/stellar-sdk";

async function runTests() {
  console.log("Running Stellar Testnet Integration Tests...\n");

  // 1. Testnet Configuration & Explorer URLs
  console.log("1. Testing Testnet configuration & Explorer URLs...");
  assert.equal(STELLAR_CONFIG.network, "TESTNET");
  assert.equal(STELLAR_CONFIG.networkPassphrase, Networks.TESTNET);
  assert.ok(STELLAR_CONFIG.horizonUrl.includes("testnet.stellar.org"));
  assert.ok(isTestnetPassphrase(STELLAR_CONFIG.networkPassphrase));
  assert.ok(isTestnetNetworkName("TESTNET"));
  assert.ok(isTestnetNetworkName("Test SDF Network ; September 2015"));
  assert.equal(STELLAR_CONFIG.defaultTestAmount, "0.1");

  const sampleTxHash = "1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef";
  const txUrl = STELLAR_CONFIG.expertExplorerTxUrl(sampleTxHash);
  assert.ok(txUrl.includes("stellar.expert/explorer/testnet/tx/"));
  assert.ok(txUrl.includes(sampleTxHash));
  console.log("   ✓ Testnet config defaults to official SDF Testnet and formats valid explorer URLs");

  // 2. Invalid Network Configuration Fail-Safe
  console.log("2. Testing invalid network fail-safe...");
  const originalEnv = process.env.NEXT_PUBLIC_STELLAR_NETWORK;
  try {
    process.env.NEXT_PUBLIC_STELLAR_NETWORK = "MAINNET";
    assert.throws(
      () => getStellarConfig(),
      /Invalid Stellar network configuration: "MAINNET"\. Only TESTNET is supported/
    );
    console.log("   ✓ Attempting to configure MAINNET throws safety error");
  } finally {
    process.env.NEXT_PUBLIC_STELLAR_NETWORK = originalEnv;
  }

  // 3. Public Key Validation
  console.log("3. Testing public key validation...");
  const validKey1 = "GDK3A37ZRX6I26XXW2DKBVLBQBR52WDZKV2XW3MMW2J4MWAOWOOEY3NP";
  const validKey2 = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
  const randomKey = Keypair.random().publicKey();
  assert.ok(isValidStellarAddress(validKey1));
  assert.ok(isValidStellarAddress(validKey2));
  assert.ok(isValidStellarAddress(randomKey));

  // Invalid keys
  assert.equal(isValidStellarAddress(""), false);
  assert.equal(isValidStellarAddress(null), false);
  assert.equal(isValidStellarAddress(undefined), false);
  assert.equal(isValidStellarAddress("not-a-key"), false);
  assert.equal(isValidStellarAddress("G12345678"), false);
  // Secret keys (S...) must never be accepted as public addresses
  assert.equal(
    isValidStellarAddress(
      "SBU2F5Z2OB5J5Q5I7EGFG37TKVYMY6G4ZYYJ6RNDYV5UOPM6W7Z4B4I"
    ),
    false
  );
  console.log("   ✓ Valid Ed25519 addresses accepted; malformed and secret keys strictly rejected");

  // 4. Address Formatting
  console.log("4. Testing address abbreviation formatting...");
  const formatted = formatStellarAddress(validKey1, 4);
  assert.equal(formatted, "GDK3...Y3NP");
  assert.equal(formatStellarAddress(null), "");
  assert.equal(formatStellarAddress(""), "");
  console.log("   ✓ Addresses correctly abbreviated to GABC...XYZ9");

  // 5. Transaction Amount Validation
  console.log("5. Testing transaction amount validation...");
  assert.equal(validateTransactionAmount("0.1").valid, true);
  assert.equal(validateTransactionAmount("0.0000001").valid, true);
  assert.equal(validateTransactionAmount("1.5").valid, true);
  assert.equal(validateTransactionAmount("5.0").valid, true);

  // Invalid amounts
  assert.equal(validateTransactionAmount("").valid, false);
  assert.equal(validateTransactionAmount("0").valid, false);
  assert.equal(validateTransactionAmount("-1").valid, false);
  assert.equal(validateTransactionAmount("abc").valid, false);
  // Capped at 5.0 XLM for safety
  assert.equal(validateTransactionAmount("10.0").valid, false);
  // Max 7 decimal places
  assert.equal(validateTransactionAmount("0.12345678").valid, false);
  console.log("   ✓ Small amounts validated; zero, negative, excessive, and malformed amounts rejected");

  // 6. Missing Destination Handling
  console.log("6. Testing missing and invalid destination handling...");
  const missingDestCheck = await validateTestTransactionPrerequisites({
    sourceAddress: validKey1,
    destinationAddress: "",
    amount: "0.1",
  });
  assert.equal(missingDestCheck.valid, false);
  assert.ok(missingDestCheck.error?.includes("not configured"));

  const invalidDestCheck = await validateTestTransactionPrerequisites({
    sourceAddress: validKey1,
    destinationAddress: "G_INVALID_KEY",
    amount: "0.1",
  });
  assert.equal(invalidDestCheck.valid, false);
  assert.ok(invalidDestCheck.error?.includes("not a valid Stellar"));

  // Secret key used as destination must be rejected
  const secretKeyDestCheck = await validateTestTransactionPrerequisites({
    sourceAddress: validKey1,
    destinationAddress: "SBU2F5Z2OB5J5Q5I7EGFG37TKVYMY6G4ZYYJ6RNDYV5UOPM6W7Z4B4I",
    amount: "0.1",
  });
  assert.equal(secretKeyDestCheck.valid, false);
  console.log("   ✓ Missing, malformed, and secret-key destinations safely rejected");

  // 7. Disconnected Wallet Handling
  console.log("7. Testing disconnected wallet handling...");
  const disconnectedCheck = await validateTestTransactionPrerequisites({
    sourceAddress: "",
    destinationAddress: validKey2,
    amount: "0.1",
  });
  assert.equal(disconnectedCheck.valid, false);
  assert.ok(disconnectedCheck.error?.includes("Connect your Stellar Testnet wallet first"));
  console.log("   ✓ Disconnected source wallet returns clear user-facing error");

  // 8. Same-Account Transfer Prevention
  console.log("8. Testing same-account transfer check...");
  const sameAccountCheck = await validateTestTransactionPrerequisites({
    sourceAddress: validKey1,
    destinationAddress: validKey1,
    amount: "0.1",
  });
  assert.equal(sameAccountCheck.valid, false);
  assert.ok(sameAccountCheck.error?.includes("cannot be identical"));
  console.log("   ✓ Source and destination collision rejected");

  // 9. SSR / Node.js Signing Guard
  console.log("9. Testing SSR / Node.js signing guard...");
  await assert.rejects(
    async () => {
      await signTestTransaction("mock-xdr", validKey1);
    },
    /Signing is only available in the browser/
  );
  console.log("   ✓ Server-side signing invocation rejected safely without leaking keys");

  // 10. Malformed Transaction Submission Handling
  console.log("10. Testing malformed transaction submission handling...");
  await assert.rejects(
    async () => {
      await submitTestTransaction("invalid-signed-xdr");
    },
    /could not be submitted/
  );
  console.log("   ✓ Submitting invalid transaction data fails gracefully with sanitized error");

  console.log("\nAll Stellar Testnet Integration Tests Passed Successfully! (10/10)");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
