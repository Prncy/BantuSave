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
  Wallet,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  Download,
  Info,
} from "lucide-react";
import { useStellarWallet } from "@/context/StellarWalletContext";
import {
  formatStellarAddress,
  STELLAR_CONFIG,
} from "@/lib/stellar";
import { cn } from "@/lib/utils";

export function StellarTestnetCard() {
  const {
    publicKey,
    connected,
    connecting,
    network,
    isFreighterInstalled,
    accountInfo,
    loadingAccount,
    error,
    connect,
    disconnect,
    refresh,
    clearError,
  } = useStellarWallet();

  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    if (!publicKey) return;
    navigator.clipboard.writeText(publicKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-kwacha/10 text-kwacha">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                Stellar Developer Wallet
              </CardTitle>
              <CardDescription className="text-xs">
                Testnet blockchain identity for smart contract preparation
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="text-[10px] font-bold tracking-wider uppercase border-amber-500/40 text-amber-600 bg-amber-500/10"
            >
              STELLAR TESTNET
            </Badge>
            <Badge
              variant={connected ? "success" : "secondary"}
              className="text-[10px]"
            >
              {connected ? "Connected" : "Not Connected"}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Important Disclaimer Note */}
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-blue-500/5 border border-blue-500/20 text-xs text-blue-700 dark:text-blue-300">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-500" />
          <p className="leading-relaxed">
            <strong className="font-semibold">Developer/Testnet:</strong> Stellar
            Testnet XLM is separate developer infrastructure. It does not replace
            or represent your Zambian Kwacha (ZMW) BantuSave savings, shares, or loan
            balances.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-600 flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-medium">{error}</p>
              {isFreighterInstalled === false && (
                <a
                  href="https://www.freighter.app/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-kwacha underline mt-1.5"
                >
                  <Download className="h-3.5 w-3.5" /> Install Freighter Wallet Extension
                </a>
              )}
            </div>
          </div>
        )}

        {connected && publicKey ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="text-xs text-muted-foreground font-medium">
                Wallet Public Address
              </span>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-muted/50 border font-mono text-xs">
                <span className="truncate" title={publicKey}>
                  {formatStellarAddress(publicKey, 6)}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={handleCopy}
                    title="Copy address"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                  </Button>
                  <a
                    href={STELLAR_CONFIG.expertExplorerAccountUrl(publicKey)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-6 w-6 inline-flex items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                    title="View on Stellar.Expert"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground font-medium">
                  Testnet XLM Balance
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5"
                  onClick={() => refresh()}
                  disabled={loadingAccount}
                  title="Query Horizon for balance"
                >
                  <RefreshCw
                    className={cn(
                      "h-3 w-3 text-muted-foreground",
                      loadingAccount && "animate-spin"
                    )}
                  />
                </Button>
              </div>
              <div className="p-2.5 rounded-lg bg-muted/50 border flex items-center justify-between">
                <span className="text-sm font-bold">
                  {loadingAccount ? (
                    <span className="text-xs text-muted-foreground animate-pulse">
                      Loading from Horizon...
                    </span>
                  ) : accountInfo?.exists ? (
                    `${accountInfo.xlmBalance} XLM`
                  ) : (
                    <span className="text-xs text-amber-600 font-medium">
                      0.0000000 XLM (Unfunded)
                    </span>
                  )}
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {network}
                </Badge>
              </div>
            </div>

            {!loadingAccount && !accountInfo?.exists && (
              <div className="sm:col-span-2 p-3 rounded-lg border border-amber-500/30 bg-amber-500/5 text-xs text-amber-800 dark:text-amber-200">
                <p className="font-semibold mb-1">Account not found on Stellar Testnet</p>
                <p className="text-[11px] leading-relaxed">
                  New Stellar accounts must be funded before they become active on the
                  ledger. Fund your testnet address with 10,000 test XLM via the official{" "}
                  <a
                    href={`https://laboratory.stellar.org/#account-creator?network=test`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold text-kwacha hover:text-kwacha-dark"
                  >
                    Stellar Laboratory Friendbot
                  </a>
                  .
                </p>
              </div>
            )}

            <div className="sm:col-span-2 flex items-center justify-between pt-2 border-t">
              <Button
                variant="outline"
                size="sm"
                onClick={() => refresh()}
                disabled={loadingAccount}
                className="text-xs h-8 gap-1.5"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", loadingAccount && "animate-spin")}
                />
                Refresh Account
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={disconnect}
                className="text-xs h-8 text-red-600 hover:text-red-700 hover:bg-red-500/10"
              >
                Disconnect Wallet
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-lg bg-muted/30 border">
            <div>
              <p className="text-sm font-semibold">Connect Freighter Wallet</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Connect your browser extension to query your Testnet account and
                prepare for future Stellar features.
              </p>
            </div>
            <Button
              size="sm"
              onClick={async () => {
                clearError();
                await connect();
              }}
              disabled={connecting}
              className="bg-kwacha hover:bg-kwacha-dark text-white text-xs shrink-0"
            >
              {connecting ? "Connecting..." : "Connect Stellar Wallet"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
