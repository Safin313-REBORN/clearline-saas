"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import type { ApiDocument, ApiSubscription, ApiWarranty } from "@/types/api";
import type { ToastMessage } from "@/types/vault";

export type DrawerEntity = "subscription" | "warranty" | "document";

export interface DrawerState {
  open: boolean;
  entityType: DrawerEntity;
  mode: "create" | "edit";
  subscription?: ApiSubscription;
  warranty?: ApiWarranty;
  document?: ApiDocument;
}

interface AppUIContextValue {
  drawer: DrawerState;
  openCreateDrawer: (entityType: DrawerEntity) => void;
  openEditSubscription: (record: ApiSubscription) => void;
  openEditWarranty: (record: ApiWarranty) => void;
  openEditDocument: (record: ApiDocument) => void;
  closeDrawer: () => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (title: string, detail?: string, variant?: ToastMessage["variant"]) => void;
}

const AppUIContext = createContext<AppUIContextValue | null>(null);

export function AppUIProvider({ children }: { children: React.ReactNode }) {
  const [drawer, setDrawer] = useState<DrawerState>({
    open: false,
    entityType: "subscription",
    mode: "create",
  });
  const [commandOpen, setCommandOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, detail?: string, variant: ToastMessage["variant"] = "default") => {
      const id = `t-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, detail, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const openCreateDrawer = useCallback((entityType: DrawerEntity) => {
    setDrawer({ open: true, entityType, mode: "create" });
  }, []);

  const openEditSubscription = useCallback((record: ApiSubscription) => {
    setDrawer({ open: true, entityType: "subscription", mode: "edit", subscription: record });
  }, []);

  const openEditWarranty = useCallback((record: ApiWarranty) => {
    setDrawer({ open: true, entityType: "warranty", mode: "edit", warranty: record });
  }, []);

  const openEditDocument = useCallback((record: ApiDocument) => {
    setDrawer({ open: true, entityType: "document", mode: "edit", document: record });
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawer((prev) => ({
      ...prev,
      open: false,
      subscription: undefined,
      warranty: undefined,
      document: undefined,
    }));
  }, []);

  return (
    <AppUIContext.Provider
      value={{
        drawer,
        openCreateDrawer,
        openEditSubscription,
        openEditWarranty,
        openEditDocument,
        closeDrawer,
        commandOpen,
        setCommandOpen,
        toasts,
        dismissToast,
        pushToast,
      }}
    >
      {children}
    </AppUIContext.Provider>
  );
}

export function useAppUI(): AppUIContextValue {
  const ctx = useContext(AppUIContext);
  if (!ctx) throw new Error("useAppUI must be used within AppUIProvider");
  return ctx;
}
