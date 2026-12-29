"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus, Trash2 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { FieldError, FieldLabel, Input } from "@/components/ui/FormFields";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorBanner, Skeleton } from "@/components/ui/StatePrimitives";
import { useAppUI } from "@/lib/app-ui";
import { ApiError, apiFetch } from "@/lib/api";
import { inviteMemberSchema } from "@/lib/schemas";
import { formatShortDate } from "@/lib/date";
import type { HouseholdResponse } from "@/types/api";

export default function HouseholdPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useAppUI();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();

  const query = useQuery({
    queryKey: ["household"],
    queryFn: () => apiFetch<HouseholdResponse>("/api/v1/household"),
  });

  const inviteMut = useMutation({
    mutationFn: (inviteEmail: string) =>
      apiFetch("/api/v1/household/invites", {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail, role: "member" }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["household"] });
      setEmail("");
      setInviteOpen(false);
      pushToast("Invitation created", "Hashed invite token stored in PostgreSQL.", "success");
    },
    onError: (err) => {
      setFieldError(err instanceof ApiError ? err.message : "Could not send invite.");
    },
  });

  const removeMut = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/household/members/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["household"] });
      pushToast("Member removed");
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldError(undefined);
    const parsed = inviteMemberSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }
    inviteMut.mutate(parsed.data.email);
  }

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[20px] font-semibold text-ink-primary tracking-[-0.02em]">
            Household Vault Governance
          </h2>
          <p className="text-[13px] text-ink-secondary mt-0.5">
            {query.data ? query.data.name : "Manage shared access and invitations."}
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setInviteOpen(true)}>
          <UserPlus className="w-3.5 h-3.5" />
          Invite Member
        </Button>
      </div>

      {query.isError && (
        <ErrorBanner
          message={query.error instanceof ApiError ? query.error.message : "Failed to load household."}
          onRetry={() => query.refetch()}
        />
      )}

      <Card>
        <CardHeader>
          <h3 className="text-[14.5px] font-semibold text-ink-primary">
            Authorized Members ({query.data?.members.length ?? 0})
          </h3>
          <span className="tabular-mono text-[11.5px] text-ink-muted">RBAC enforced server-side</span>
        </CardHeader>

        {query.isLoading ? (
          <div className="p-5 space-y-2.5">
            {[1, 2].map((n) => (
              <Skeleton key={n} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-canvas border-b border-hairline text-[10.5px] uppercase tracking-[0.06em] font-medium text-ink-muted">
                  <th className="py-2.5 px-5">Email</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Added</th>
                  <th className="py-2.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-[13px]">
                {(query.data?.members ?? []).map((m) => (
                  <tr key={m.id} className="hover:bg-canvas/60">
                    <td className="py-3.5 px-5 tabular-mono text-ink-primary">{m.email}</td>
                    <td className="py-3.5 px-3">
                      <StatusBadge variant={m.role === "owner" ? "brand" : "neutral"} label={m.role} hideDot />
                    </td>
                    <td className="py-3.5 px-3">
                      <StatusBadge
                        variant={m.user_id ? "safe" : "upcoming"}
                        label={m.user_id ? "Active" : "Invite Pending"}
                      />
                    </td>
                    <td className="py-3.5 px-3 tabular-mono text-[12px] text-ink-secondary">
                      {formatShortDate(m.created_at)}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      {m.role !== "owner" && (
                        <button
                          type="button"
                          onClick={() => removeMut.mutate(m.id)}
                          aria-label={`Remove ${m.email}`}
                          className="p-1.5 rounded-[4px] text-ink-muted hover:text-status-urgentText hover:bg-status-urgentBg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={inviteOpen}
        onClose={() => {
          setInviteOpen(false);
          setFieldError(undefined);
        }}
        title="Invite Household Member"
        subtitle="Generates a SHA-256 hashed 7-day invitation token."
        maxWidthClass="max-w-[440px]"
      >
        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          <div>
            <FieldLabel htmlFor="invite-email">Member email</FieldLabel>
            <Input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="partner@domain.com"
              error={Boolean(fieldError)}
            />
            <FieldError message={fieldError} />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={inviteMut.isPending}>
              {inviteMut.isPending ? "Inviting..." : "Send Invite"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
