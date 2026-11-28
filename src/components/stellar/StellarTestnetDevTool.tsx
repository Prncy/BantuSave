"use client";

import * as React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Send,
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Loader2,
  Terminal,
  ShieldAlert,
  ArrowRight,
} from "lucide-react";
import { useStellarWallet } from "@/context/StellarWalletContext";
import {
  STELLAR_CONFIG,
  formatStellarAddress,
  isValidStellarAddress,
  executeTestnetTransaction,
  type TransactionStepState,
  type TestnetTransactionResult,
} from "@/lib/stellar";
import { cn } from "@/lib/utils";

export function StellarTestnetDevTool() {
  const {
    publicKey,
    connected,
    connecting,
    network,
    accountInfo,
    loadingAccount,
    connect,
    refresh,
  } = useStellarWallet();

  const [stepState, setStepState] = React.useState<TransactionStepState>("idle");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [txResult, setTxResult] = React.useState<TestnetTransactionResult | null>(null);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const destinationAddress = STELLAR_CONFIG.testDestinationAddress;
  const isDestinationConfigured = Boolean(
    destinationAddress && isValidStellarAddress(destinationAddress)
  );
  const testAmount = STELLAR_CONFIG.defaultTestAmount;

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const isBusy =
    stepState === "preparing" ||
    stepState === "awaiting_signature" ||
    stepState === "submitting" ||
    stepState === "verifying";

  const canExecute =
    connected &&
    Boolean(publicKey) &&
    isDestinationConfigured &&
    !isBusy &&
    Boolean(accountInfo?.exists) &&
    parseFloat(accountInfo?.xlmBalance || "0") >= parseFloat(testAmount) + 0.00001;

  const handleSendTestTransaction = async () => {
    if (!publicKey) {
      setErrorMessage("Connect your Stellar Testnet wallet first.");
      return;
    }

    if (!isDestinationConfigured || !destinationAddress) {
      setErrorMessage("Developer Testnet destination is not configured.");
      return;
    }

    setErrorMessage(null);
    setTxResult(null);

    try {
      const result = await executeTestnetTransaction({
        sourceAddress: publicKey,
        destinationAddress,
        amount: testAmount,
        onProgress: (state) => setStepState(state),
      });

      setTxResult(result);
      setStepState("success");
      // Refresh source account balance to show updated XLM on testnet
      await refresh();
    } catch (err) {
      setStepState("error");
      const msg =
        err instanceof Error ? err.message : "The Testnet transaction could not be executed.";
      setErrorMessage(msg);
    }
  };

  return (
    <Card className="border-amber-500/30 bg-gradient-to-br from-card to-amber-500/[0.02] shadow-sm">
      <CardHeader className="pb-3 border-b border-border/60">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Terminal className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base font-semibold">
                  Developer Tools: Stellar Testnet
                </CardTitle>
                <Badge
                  variant="outline"
                  className="text-[10px] font-bold border-amber-500/40 text-amber-600 bg-amber-500/10"
                >
                  TESTNET ONLY
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Prove real on-chain transaction preparation, Freighter signing, and Horizon verification
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Badge
              variant={connected ? "success" : "secondary"}
              className="text-[10px]"
            >
              {connected ? "Wallet Connected" : "Wallet Disconnected"}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {/* Strict Non-Financial Disclaimer Notice */}
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <p className="leading-relaxed">
            <strong className="font-semibold">Infrastructure Verification Tool:</strong> This developer
            transaction is strictly for testing the Stellar integration. It does{" "}
            <strong>NOT</strong> represent a savings contribution, loan, repayment, or real-money transfer,
            and does not alter BantuSave financial ledger balances.
          </p>
        </div>

        {/* Configuration & Accounts Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {/* Source Account Box */}
          <div className="p-3 rounded-lg border bg-muted/40 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-muted-foreground">Source Account (Freighter)</span>
              {connected && (
                <button
                  type="button"
                  onClick={() => refresh()}
                  disabled={loadingAccount}
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                  title="Refresh balance"
                >
                  <RefreshCw className={cn("h-3 w-3", loadingAccount && "animate-spin")} />
                  <span>Refresh</span>
                </button>
              )}
            </div>

            {connected && publicKey ? (
              <div className="space-y-1 font-mono">
                <div className="flex items-center justify-between bg-background/80 px-2 py-1.5 rounded border">
                  <span title={publicKey}>{formatStellarAddress(publicKey, 6)}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopy(publicKey, "source")}
                      className="text-muted-foreground hover:text-foreground p-0.5"
                      title="Copy public address"
                    >
                      {copiedKey === "source" ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                    <a
                      href={STELLAR_CONFIG.expertExplorerAccountUrl(publicKey)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground hover:text-foreground p-0.5"
                      title="View on Stellar.Expert"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <div className="text-[11px] text-muted-foreground flex justify-between pt-0.5">
                  <span>Balance:</span>
                  <span className="font-bold text-foreground">
                    {loadingAccount ? "Checking..." : accountInfo?.exists ? `${accountInfo.xlmBalance} XLM` : "0 XLM (Unfunded)"}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between py-1">
                <span className="text-muted-foreground italic">Not connected</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => connect()}
                  disabled={connecting}
                >
                  {connecting ? "Connecting..." : "Connect Freighter"}
                </Button>
              </div>
            )}
          </div>

          {/* Destination Account Box */}
          <div className="p-3 rounded-lg border bg-muted/40 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-muted-foreground">Destination (Developer Config)</span>
              <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
                Amount: {testAmount} XLM
              </span>
            </div>

            {isDestinationConfigured && destinationAddress ? (
              <div className="space-y-1 font-mono">
                <div className="flex items-center justify-between bg-background/80 px-2 py-1.5 rounded border">
                  <span title={destinationAddress}>
                    {formatStellarAddress(destinationAddress, 6)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopy(destinationAddress, "dest")}
                      className="text-muted-foreground hover:text-foreground p-0.5"
                      title="Copy destination address"
                    >
                      {copiedKey === "dest" ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                    <a
                      href={STELLAR_CONFIG.expertExplorerAccountUrl(destinationAddress)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground hover:text-foreground p-0.5"
                      title="View on Stellar.Expert"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 pt-0.5">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Valid Testnet Destination Configured</span>
                </div>
              </div>
            ) : (
              <div className="p-2 rounded bg-red-500/10 border border-red-500/20 text-red-600 text-[11px]">
                NEXT_PUBLIC_STELLAR_TEST_DESTINATION is missing or invalid in environment.
              </div>
            )}
          </div>
        </div>

        {/* Progress State Indicator */}
        {isBusy && (
          <div className="p-3 rounded-lg border border-blue-500/30 bg-blue-500/5 text-xs text-blue-800 dark:text-blue-300 flex items-center gap-3">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <div>
              <span className="font-semibold capitalize">{stepState.replace("_", " ")}: </span>
              {stepState === "preparing" && "Building official Stellar Testnet transaction envelope..."}
              {stepState === "awaiting_signature" && "Please review and approve the transaction in the Freighter popup..."}
              {stepState === "submitting" && "Submitting signed transaction to Stellar Testnet Horizon..."}
              {stepState === "verifying" && "Confirming on-chain transaction execution and ledger details..."}
            </div>
          </div>
        )}

        {/* Error Message Display */}
        {errorMessage && (
          <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
            <div className="space-y-1">
              <p className="font-semibold">Transaction Error</p>
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Success Transaction Result Display */}
        {txResult && (
          <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-emerald-500/20">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
                <span className="font-bold text-sm">Developer Testnet Transaction Confirmed</span>
              </div>
              <Badge className="bg-emerald-600 text-white text-[10px]">
                {txResult.status.toUpperCase()}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-muted-foreground">Network:</span>
                <p className="font-semibold">{txResult.network}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Amount:</span>
                <p className="font-semibold font-mono">{parseFloat(txResult.amount).toFixed(7)} XLM</p>
              </div>
              <div>
                <span className="text-muted-foreground">From:</span>
                <p className="font-mono text-[11px]" title={txResult.source}>
                  {formatStellarAddress(txResult.source, 6)}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">To:</span>
                <p className="font-mono text-[11px]" title={txResult.destination}>
                  {formatStellarAddress(txResult.destination, 6)}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-muted-foreground">Transaction Hash:</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="font-mono text-[11px] font-semibold truncate bg-background/80 px-2 py-1 rounded border flex-1">
                    {txResult.hash}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy(txResult.hash, "txhash")}
                    className="p-1.5 rounded border hover:bg-muted text-muted-foreground hover:text-foreground"
                    title="Copy Transaction Hash"
                  >
                    {copiedKey === "txhash" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">Ledger:</span>
                <p className="font-mono text-[11px]">#{txResult.ledger}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Timestamp:</span>
                <p className="text-[11px]">{new Date(txResult.timestamp).toLocaleString()}</p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <a
                href={txResult.explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
              >
                <span>View on Stellar.Expert</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}

        {/* Action Button */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <span className="text-xs text-muted-foreground">
            Sends {testAmount} XLM to the configured developer Testnet account.
          </span>

          <Button
            type="button"
            onClick={handleSendTestTransaction}
            disabled={!canExecute}
            className="bg-amber-600 hover:bg-amber-700 text-white text-xs h-9 gap-1.5 shrink-0 w-full sm:w-auto"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Processing Transaction...</span>
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>Send Testnet XLM</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
