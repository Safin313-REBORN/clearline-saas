"use client";

import React from "react";
import { Printer, Download, ShieldCheck, FileText, CheckCircle2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ClearlineLogo } from "@/components/brand/ClearlineLogo";
import { daysUntil, formatCurrency, formatShortDate, getUrgencyTier } from "@/lib/date";
import type { WarrantyRecord } from "@/types/vault";

interface ClaimPacketModalProps {
  warranty: WarrantyRecord | null;
  onClose: () => void;
  onExported?: () => void;
}

export function ClaimPacketModal({ warranty, onClose, onExported }: ClaimPacketModalProps) {
  if (!warranty) return null;

  const daysLeft = daysUntil(warranty.warrantyExpiryDate);
  const tier = getUrgencyTier(daysLeft);
  const isImageReceipt = warranty.receipt?.mimeType?.startsWith("image/") && warranty.receipt?.dataUrl;

  function handleDownloadSummary() {
    if (!warranty) return;
    const summary = [
      "CLEARLINE WARRANTY CLAIM PACKET",
      "================================",
      `Generated: ${new Date().toISOString().slice(0, 10)}`,
      `Packet Ref: CLM-${warranty.orderNumber}`,
      "",
      "ASSET IDENTIFICATION",
      `Product:        ${warranty.productName}`,
      `Manufacturer:   ${warranty.manufacturer}`,
      `Category:       ${warranty.category}`,
      `Serial Number:  ${warranty.serialNumber}`,
      `Order Number:   ${warranty.orderNumber}`,
      "",
      "PURCHASE & COVERAGE EVIDENCE",
      `Merchant:       ${warranty.merchant}`,
      `Purchase Date:  ${warranty.purchaseDate}`,
      `Purchase Price: ${formatCurrency(warranty.purchasePrice)}`,
      `Coverage Type:  ${warranty.coverageType}`,
      `Return Cutoff:  ${warranty.returnWindowEnd}`,
      `Warranty Ends:  ${warranty.warrantyExpiryDate}`,
      `Holder / Owner: ${warranty.owner}`,
      "",
      "ATTACHED RECEIPT ARTIFACT",
      warranty.receipt
        ? `File: ${warranty.receipt.name} (${Math.round(warranty.receipt.sizeBytes / 1024)} KB)`
        : "No binary receipt attached.",
      "",
      "NOTES",
      warranty.notes ?? "None recorded.",
    ].join("\n");

    const blob = new Blob([summary], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `claim-packet-${warranty.serialNumber.toLowerCase()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onExported?.();
  }

  return (
    <Modal
      open={Boolean(warranty)}
      onClose={onClose}
      title="Warranty Claim Packet"
      subtitle={`Packet Ref: CLM-${warranty.orderNumber} · Print-ready structured evidence`}
      maxWidthClass="max-w-[700px]"
      printPacket
    >
      <div className="p-6 space-y-6 bg-surface">
        {/* Printable Packet Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-hairline">
          <div>
            <ClearlineLogo size="sm" badge="CLAIM PACKET" />
            <p className="text-[12px] text-ink-muted mt-2 tabular-mono">
              REF: CLM-{warranty.orderNumber}
            </p>
          </div>
          <div className="sm:text-right">
            <StatusBadge
              variant={daysLeft < 0 ? "neutral" : tier}
              label={daysLeft < 0 ? "EXPIRED" : `${daysLeft}D COVERAGE LEFT`}
            />
            <p className="text-[11.5px] text-ink-muted mt-1.5 tabular-mono">
              Compiled {formatShortDate(new Date().toISOString().slice(0, 10))}
            </p>
          </div>
        </div>

        {/* Asset Summary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-control bg-canvas border border-hairline">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-muted">
              Covered Asset
            </p>
            <p className="text-[15px] font-semibold text-ink-primary mt-1">
              {warranty.productName}
            </p>
            <p className="text-[12.5px] text-ink-secondary mt-0.5">
              {warranty.manufacturer} · {warranty.category}
            </p>
            <div className="mt-3 pt-3 border-t border-hairline space-y-1.5 text-[12px]">
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Serial Number</span>
                <span className="tabular-mono font-medium text-ink-primary">
                  {warranty.serialNumber}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Order Ref</span>
                <span className="tabular-mono text-ink-primary">{warranty.orderNumber}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Coverage Class</span>
                <span className="text-ink-primary">{warranty.coverageType}</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-control bg-canvas border border-hairline">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-muted">
              Purchase & Coverage Dates
            </p>
            <p className="tabular-mono text-[20px] font-semibold text-ink-primary mt-1">
              {formatCurrency(warranty.purchasePrice)}
            </p>
            <p className="text-[12.5px] text-ink-secondary mt-0.5">{warranty.merchant}</p>
            <div className="mt-3 pt-3 border-t border-hairline space-y-1.5 text-[12px]">
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Purchase Date</span>
                <span className="tabular-mono text-ink-primary">
                  {formatShortDate(warranty.purchaseDate)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Return Window</span>
                <span className="tabular-mono text-ink-primary">
                  {formatShortDate(warranty.returnWindowEnd)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Warranty Expiry</span>
                <span className="tabular-mono font-medium text-ink-primary">
                  {formatShortDate(warranty.warrantyExpiryDate)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Receipt Evidence Box */}
        <div className="border border-hairline rounded-control overflow-hidden">
          <div className="px-4 py-2.5 bg-canvas border-b border-hairline flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-ink-primary flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-brand" />
              Attached Proof of Purchase
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-status-safeText tabular-mono">
              <CheckCircle2 className="w-3 h-3" />
              Integrity recorded
            </span>
          </div>
          {warranty.receipt ? (
            <div className="p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                <span className="tabular-mono text-ink-primary font-medium break-all">
                  {warranty.receipt.name}
                </span>
                <span className="tabular-mono text-ink-muted">
                  {Math.max(1, Math.round(warranty.receipt.sizeBytes / 1024))} KB · Uploaded{" "}
                  {formatShortDate(warranty.receipt.uploadedAt)}
                </span>
              </div>
              {isImageReceipt && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={warranty.receipt.dataUrl}
                  alt={`Receipt for ${warranty.productName}`}
                  className="max-h-56 w-auto object-contain border border-hairline rounded-[4px] bg-canvas"
                />
              )}
            </div>
          ) : (
            <div className="p-4 text-[12.5px] text-ink-muted">
              No receipt file attached. Edit this record to upload PDF/PNG/JPG evidence.
            </div>
          )}
        </div>

        {/* Notes & Verification Footnote */}
        <div className="flex items-start gap-2.5 p-3.5 rounded-control bg-brand-tint border border-brand-border text-[12px] text-ink-primary">
          <ShieldCheck className="w-4 h-4 text-brand shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {warranty.notes
              ? warranty.notes
              : "Claim packet generated from Clearline structured warranty ledger. Confirm merchant RMA requirements before submission."}
          </p>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-hairline flex flex-wrap items-center justify-between gap-3 no-print">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close preview
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleDownloadSummary}>
              <Download className="w-3.5 h-3.5" />
              Download summary (.txt)
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
