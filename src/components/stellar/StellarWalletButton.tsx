"use client";

import * as React from "react";
import {
  Wallet,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  LogOut,
  AlertCircle,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useStellarWallet } from "@/context/StellarWalletContext";
import { formatStellarAddress, STELLAR_CONFIG } from "@/lib/stellar";
import { cn } from "@/lib/utils";

export function StellarWalletButton() {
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

  const [popoverOpen, setPopoverOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    if (!publicKey) return;
    navigator.clipboard.writeText(publicKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative">
      {connected && publicKey ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setPopoverOpen(!popoverOpen);
            clearError();
          }}
          className="h-9 gap-2 border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 text-xs font-medium"
        >
          <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="hidden sm:inline text-muted-foreground font-normal">
            {network}:
          </span>
          <span className="font-mono">{formatStellarAddress(publicKey, 4)}</span>
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          disabled={connecting}
          onClick={async () => {
            clearError();
            const ok = await connect();
            if (ok) {
              setPopoverOpen(false);
            } else {
              setPopoverOpen(true);
            }
          }}
          className="h-9 gap-2 text-xs font-medium border-kwacha/40 hover:bg-kwacha/5"
        >
          <Wallet className="h-3.5 w-3.5 text-kwacha" />
          <span>{connecting ? "Connecting..." : "Connect Stellar Wallet"}</span>
          <Badge
            variant="outline"
            className="text-[9px] uppercase px-1 py-0 border-amber-500/40 text-amber-600 bg-amber-500/10 hidden md:inline-flex"
          >
            Testnet
          </Badge>
        </Button>
      )}

      {popoverOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setPopoverOpen(false)}
          />
          <div className="absolute right-0 mt-2 z-50 w-80 sm:w-96 rounded-xl border bg-background p-4 shadow-xl text-left">
            <div className="flex items-center justify-between pb-3 border-b">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm">Stellar Wallet</span>
                <Badge
                  variant="outline"
                  className="text-[10px] uppercase font-bold border-amber-500/40 text-amber-600 bg-amber-500/10"
                >
                  STELLAR TESTNET
                </Badge>
              </div>
              <span className="text-[11px] text-muted-foreground">
                Developer Mode
              </span>
            </div>

            {error && (
              <div className="mt-3 p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-600 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p>{error}</p>
                  {isFreighterInstalled === false && (
                    <a
                      href="https://www.freighter.app/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-kwacha underline mt-1.5"
                    >
                      <Download className="h-3 w-3" /> Get Freighter Wallet Extension
                    </a>
                  )}
                </div>
              </div>
            )}

            {connected && publicKey ? (
              <div className="mt-3 space-y-3">
                <div>
                  <div className="text-[11px] text-muted-foreground font-medium mb-1">
                    Public Address
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-muted/50 border text-xs font-mono">
                    <span className="truncate">{publicKey}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 shrink-0"
                      onClick={handleCopy}
                      title="Copy public address"
                    >
                      {copied ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="p-3 rounded-lg border bg-muted/20">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">
                      Testnet XLM Balance:
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5"
                      onClick={() => refresh()}
                      disabled={loadingAccount}
                      title="Refresh balance from Horizon"
                    >
                      <RefreshCw
                        className={cn(
                          "h-3 w-3 text-muted-foreground",
                          loadingAccount && "animate-spin"
                        )}
                      />
                    </Button>
                  </div>
                  <div className="text-lg font-bold mt-0.5 text-foreground">
                    {loadingAccount ? (
                      <span className="text-xs text-muted-foreground animate-pulse">
                        Querying Horizon...
                      </span>
                    ) : accountInfo?.exists ? (
                      `${accountInfo.xlmBalance} XLM`
                    ) : (
                      <span className="text-xs text-amber-600 font-medium">
                        Unfunded Account (0.0000000 XLM)
                      </span>
                    )}
                  </div>
                  {!loadingAccount && !accountInfo?.exists && (
                    <p className="text-[11px] text-muted-foreground mt-1.5">
                      This account is not yet funded on Testnet. Fund it with 10,000
                      test XLM using official{" "}
                      <a
                        href={`https://laboratory.stellar.org/#account-creator?network=test`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-kwacha underline font-medium"
                      >
                        Stellar Laboratory Friendbot
                      </a>
                      .
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t flex items-center justify-between">
                  <a
                    href={STELLAR_CONFIG.expertExplorerAccountUrl(publicKey)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                  >
                    View on Explorer <ExternalLink className="h-3 w-3" />
                  </a>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      disconnect();
                      setPopoverOpen(false);
                    }}
                    className="h-7 text-xs text-red-600 hover:text-red-700 hover:bg-red-500/10"
                  >
                    <LogOut className="mr-1 h-3 w-3" /> Disconnect
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-3 text-center py-4">
                <p className="text-xs text-muted-foreground mb-3">
                  Connect your Freighter browser wallet to interact with Stellar
                  Testnet.
                </p>
                <Button
                  size="sm"
                  className="w-full bg-kwacha hover:bg-kwacha-dark text-white text-xs"
                  onClick={connect}
                  disabled={connecting}
                >
                  {connecting ? "Connecting..." : "Connect Freighter Wallet"}
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
