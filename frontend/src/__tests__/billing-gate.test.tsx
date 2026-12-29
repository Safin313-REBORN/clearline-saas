import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const apiFetchMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    user: {
      id: "u-1",
      email: "starter@example.com",
      full_name: "Starter User",
      currency: "USD",
      plan_tier: "free",
      email_verified: true,
      created_at: "2026-12-29T00:00:00Z",
    },
  }),
}));

vi.mock("@/lib/app-ui", () => ({
  useAppUI: () => ({
    pushToast: vi.fn(),
  }),
}));

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    apiFetch: (...args: unknown[]) => apiFetchMock(...args),
    downloadVaultArchive: vi.fn(),
  };
});

import BillingExportPage from "@/app/app/billing/page";

describe("Billing plan gate UI", () => {
  it("displays Free tier 5-item cap messaging and triggers checkout upgrade", async () => {
    apiFetchMock.mockImplementation((path: string) => {
      if (path === "/api/v1/billing/status") {
        return Promise.resolve({
          plan_tier: "free",
          stripe_configured: false,
          stripe_test_mode: true,
          free_plan_limit: 5,
        });
      }
      if (path === "/api/v1/dashboard/summary") {
        return Promise.resolve({
          counts: { subscriptions: 3, warranties: 1, documents: 1, total: 5 },
        });
      }
      if (path === "/api/v1/billing/checkout-session") {
        return Promise.resolve({
          mode: "sandbox",
          url: "http://localhost:3000/app/billing?sandbox=checkout&plan=personal",
          message: "Stripe test keys are not configured in this environment.",
        });
      }
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    });

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={qc}>
        <BillingExportPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("5 / 5")).toBeTruthy();
    });
    expect(screen.getByText("Free Starter enforces a 5-item server-side cap.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Personal $49/yr" }));

    await waitFor(() => {
      expect(apiFetchMock).toHaveBeenCalledWith("/api/v1/billing/checkout-session", {
        method: "POST",
        body: JSON.stringify({ plan: "personal", interval: "annual" }),
      });
    });
    expect(screen.getByText("Stripe test keys are not configured in this environment.")).toBeTruthy();
  });
});
