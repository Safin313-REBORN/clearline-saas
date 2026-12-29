import React from "react";
import { AppUIProvider } from "@/lib/app-ui";
import { AppShell } from "@/components/app/AppShell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppUIProvider>
      <AppShell>{children}</AppShell>
    </AppUIProvider>
  );
}
