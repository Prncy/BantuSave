"use client";

import * as React from "react";
import {
  STELLAR_CONFIG,
  connectFreighter,
  isFreighterAvailable,
  getFreighterAddress,
  fetchStellarAccount,
  type StellarAccountInfo,
} from "@/lib/stellar";

export interface StellarWalletContextValue {
  publicKey: string | null;
  connected: boolean;
  connecting: boolean;
  network: "TESTNET";
  isFreighterInstalled: boolean | null;
  accountInfo: StellarAccountInfo | null;
  loadingAccount: boolean;
  error: string | null;
  connect: () => Promise<boolean>;
  disconnect: () => void;
  refresh: () => Promise<void>;
  clearError: () => void;
}

const StellarWalletContext = React.createContext<
  StellarWalletContextValue | undefined
>(undefined);

const STORAGE_KEY = "bantusave_stellar_connected";

export function StellarWalletProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [publicKey, setPublicKey] = React.useState<string | null>(null);
  const [connecting, setConnecting] = React.useState<boolean>(false);
  const [isFreighterInstalled, setIsFreighterInstalled] = React.useState<
    boolean | null
  >(null);
  const [accountInfo, setAccountInfo] =
    React.useState<StellarAccountInfo | null>(null);
  const [loadingAccount, setLoadingAccount] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const clearError = React.useCallback(() => setError(null), []);

  // Check if Freighter extension is present on mount
  React.useEffect(() => {
    let mounted = true;

    async function checkInstalled() {
      const installed = await isFreighterAvailable();
      if (mounted) {
        setIsFreighterInstalled(installed);
      }
    }

    checkInstalled();
    return () => {
      mounted = false;
    };
  }, []);

  // Fetch live account state from Horizon whenever publicKey updates
  const loadAccount = React.useCallback(async (address: string) => {
    setLoadingAccount(true);
    try {
      const info = await fetchStellarAccount(address);
      setAccountInfo(info);
    } catch {
      setAccountInfo({
        publicKey: address,
        exists: false,
        xlmBalance: "0.0000000",
        allBalances: [],
        error: "Failed to query Stellar Testnet account.",
      });
    } finally {
      setLoadingAccount(false);
    }
  }, []);

  // Re-read account on demand
  const refresh = React.useCallback(async () => {
    if (!publicKey) return;
    await loadAccount(publicKey);
  }, [publicKey, loadAccount]);

  // Attempt auto-restore if user previously connected in this session
  React.useEffect(() => {
    let mounted = true;

    async function tryRestore() {
      if (typeof window === "undefined") return;
      const wasConnected = sessionStorage.getItem(STORAGE_KEY) === "true";
      if (!wasConnected) return;

      const installed = await isFreighterAvailable();
      if (!installed) {
        sessionStorage.removeItem(STORAGE_KEY);
        return;
      }

      const existingAddress = await getFreighterAddress();
      if (mounted && existingAddress) {
        setPublicKey(existingAddress);
        await loadAccount(existingAddress);
      }
    }

    tryRestore();
    return () => {
      mounted = false;
    };
  }, [loadAccount]);

  const connect = React.useCallback(async (): Promise<boolean> => {
    setConnecting(true);
    setError(null);

    try {
      const res = await connectFreighter();

      if (!res.success || !res.publicKey) {
        setError(res.error || "Failed to connect to Freighter wallet.");
        return false;
      }

      setPublicKey(res.publicKey);
      if (typeof window !== "undefined") {
        sessionStorage.setItem(STORAGE_KEY, "true");
      }

      await loadAccount(res.publicKey);
      return true;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unexpected wallet error";
      setError(msg);
      return false;
    } finally {
      setConnecting(false);
    }
  }, [loadAccount]);

  const disconnect = React.useCallback(() => {
    setPublicKey(null);
    setAccountInfo(null);
    setError(null);
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const value = React.useMemo<StellarWalletContextValue>(
    () => ({
      publicKey,
      connected: publicKey !== null,
      connecting,
      network: STELLAR_CONFIG.network,
      isFreighterInstalled,
      accountInfo,
      loadingAccount,
      error,
      connect,
      disconnect,
      refresh,
      clearError,
    }),
    [
      publicKey,
      connecting,
      isFreighterInstalled,
      accountInfo,
      loadingAccount,
      error,
      connect,
      disconnect,
      refresh,
      clearError,
    ]
  );

  return (
    <StellarWalletContext.Provider value={value}>
      {children}
    </StellarWalletContext.Provider>
  );
}

export function useStellarWallet(): StellarWalletContextValue {
  const context = React.useContext(StellarWalletContext);
  if (!context) {
    throw new Error(
      "useStellarWallet must be used within a StellarWalletProvider"
    );
  }
  return context;
}
