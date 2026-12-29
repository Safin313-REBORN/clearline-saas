"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Upload, FileText, Trash2, X } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { FieldError, FieldLabel, Input, Select, Textarea } from "@/components/ui/FormFields";
import { ErrorBanner } from "@/components/ui/StatePrimitives";
import { useAppUI, type DrawerEntity } from "@/lib/app-ui";
import { ApiError, apiFetch } from "@/lib/api";
import { documentSchema, subscriptionSchema, warrantySchema } from "@/lib/schemas";
import { addDaysISO, getTodayUTC } from "@/lib/date";
import { cn } from "@/lib/cn";
import type {
  ApiWarranty,
  BillingCycle,
  DocumentType,
  SubscriptionStatus,
} from "@/types/api";

export function RecordDrawer() {
  const queryClient = useQueryClient();
  const { drawer, closeDrawer, pushToast } = useAppUI();

  const [entityType, setEntityType] = useState<DrawerEntity>(drawer.entityType);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<{ message: string; isPlanLimit?: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  // Subscription state
  const [vendorName, setVendorName] = useState("");
  const [category, setCategory] = useState("Software");
  const [amount, setAmount] = useState("19.99");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [nextBillingDate, setNextBillingDate] = useState(addDaysISO(14, getTodayUTC()));
  const [trialEndDate, setTrialEndDate] = useState("");
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>("active");
  const [cancelUrl, setCancelUrl] = useState("");
  const [subNotes, setSubNotes] = useState("");

  // Warranty state
  const [itemName, setItemName] = useState("");
  const [brand, setBrand] = useState("");
  const [modelNumber, setModelNumber] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [merchant, setMerchant] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(getTodayUTC());
  const [purchasePrice, setPurchasePrice] = useState("");
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState(addDaysISO(365, getTodayUTC()));
  const [returnWindowEnd, setReturnWindowEnd] = useState("");
  const [warNotes, setWarNotes] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Document state
  const [docTitle, setDocTitle] = useState("");
  const [docType, setDocType] = useState<DocumentType>("insurance");
  const [issuer, setIssuer] = useState("");
  const [identifierMask, setIdentifierMask] = useState("");
  const [expiryDate, setExpiryDate] = useState(addDaysISO(180, getTodayUTC()));
  const [renewalUrl, setRenewalUrl] = useState("");
  const [docNotes, setDocNotes] = useState("");

  useEffect(() => {
    if (!drawer.open) return;
    setEntityType(drawer.entityType);
    setErrors({});
    setApiError(null);
    setReceiptFile(null);
    setDragActive(false);

    if (drawer.mode === "edit" && drawer.entityType === "subscription" && drawer.subscription) {
      const s = drawer.subscription;
      setVendorName(s.vendor_name);
      setCategory(s.category);
      setAmount((s.amount_cents / 100).toFixed(2));
      setBillingCycle(s.billing_cycle);
      setNextBillingDate(s.next_billing_date);
      setTrialEndDate(s.trial_end_date ?? "");
      setSubStatus(s.status);
      setCancelUrl(s.cancel_url ?? "");
      setSubNotes(s.notes ?? "");
    } else if (drawer.mode === "edit" && drawer.entityType === "warranty" && drawer.warranty) {
      const w = drawer.warranty;
      setItemName(w.item_name);
      setBrand(w.brand);
      setModelNumber(w.model_number ?? "");
      setSerialNumber(w.serial_number);
      setMerchant(w.merchant);
      setPurchaseDate(w.purchase_date);
      setPurchasePrice((w.purchase_price_cents / 100).toFixed(2));
      setWarrantyExpiryDate(w.warranty_expiry_date);
      setReturnWindowEnd(w.return_window_end ?? "");
      setWarNotes(w.notes ?? "");
    } else if (drawer.mode === "edit" && drawer.entityType === "document" && drawer.document) {
      const d = drawer.document;
      setDocTitle(d.doc_title);
      setDocType(d.doc_type);
      setIssuer(d.issuer);
      setIdentifierMask(d.identifier_masked);
      setExpiryDate(d.expiry_date);
      setRenewalUrl(d.renewal_url ?? "");
      setDocNotes(d.notes ?? "");
    } else {
      const today = getTodayUTC();
      setVendorName("");
      setCategory("Software");
      setAmount("19.99");
      setBillingCycle("monthly");
      setNextBillingDate(addDaysISO(14, today));
      setTrialEndDate("");
      setSubStatus("active");
      setCancelUrl("");
      setSubNotes("");

      setItemName("");
      setBrand("");
      setModelNumber("");
      setSerialNumber("");
      setMerchant("");
      setPurchaseDate(today);
      setPurchasePrice("");
      setWarrantyExpiryDate(addDaysISO(365, today));
      setReturnWindowEnd(addDaysISO(30, today));
      setWarNotes("");

      setDocTitle("");
      setDocType("insurance");
      setIssuer("");
      setIdentifierMask("");
      setExpiryDate(addDaysISO(180, today));
      setRenewalUrl("");
      setDocNotes("");
    }
  }, [drawer]);

  async function invalidateVault() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] }),
      queryClient.invalidateQueries({ queryKey: ["warranties"] }),
      queryClient.invalidateQueries({ queryKey: ["documents"] }),
    ]);
  }

  function mapZodIssues(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>) {
    const next: Record<string, string> = {};
    for (const issue of issues) {
      next[String(issue.path[0] ?? "")] = issue.message;
    }
    return next;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setApiError(null);
    setSaving(true);

    try {
      if (entityType === "subscription") {
        const parsed = subscriptionSchema.safeParse({
          vendor_name: vendorName,
          category,
          amount,
          billing_cycle: billingCycle,
          next_billing_date: nextBillingDate,
          trial_end_date: trialEndDate || null,
          status: subStatus,
          cancel_url: cancelUrl || null,
          notes: subNotes || null,
          auto_renew: subStatus !== "canceled",
        });
        if (!parsed.success) {
          setErrors(mapZodIssues(parsed.error.issues));
          setSaving(false);
          return;
        }
        const body = {
          vendor_name: parsed.data.vendor_name,
          category: parsed.data.category,
          amount_cents: Math.round(parsed.data.amount * 100),
          currency: parsed.data.currency,
          billing_cycle: parsed.data.billing_cycle,
          next_billing_date: parsed.data.next_billing_date,
          trial_end_date: parsed.data.trial_end_date || null,
          auto_renew: parsed.data.auto_renew,
          status: parsed.data.status,
          cancel_url: parsed.data.cancel_url || null,
          notes: parsed.data.notes || null,
        };
        if (drawer.mode === "edit" && drawer.subscription) {
          await apiFetch(`/api/v1/subscriptions/${drawer.subscription.id}`, {
            method: "PATCH",
            body: JSON.stringify(body),
          });
          pushToast("Subscription updated", `${body.vendor_name} saved.`, "success");
        } else {
          await apiFetch("/api/v1/subscriptions", {
            method: "POST",
            body: JSON.stringify(body),
          });
          pushToast("Subscription created", `${body.vendor_name} added to vault.`, "success");
        }
      } else if (entityType === "warranty") {
        const parsed = warrantySchema.safeParse({
          item_name: itemName,
          brand,
          model_number: modelNumber || null,
          serial_number: serialNumber,
          merchant,
          purchase_date: purchaseDate,
          purchase_price: purchasePrice,
          warranty_expiry_date: warrantyExpiryDate,
          return_window_end: returnWindowEnd || null,
          notes: warNotes || null,
        });
        if (!parsed.success) {
          setErrors(mapZodIssues(parsed.error.issues));
          setSaving(false);
          return;
        }
        const body = {
          item_name: parsed.data.item_name,
          brand: parsed.data.brand,
          model_number: parsed.data.model_number || null,
          serial_number: parsed.data.serial_number,
          merchant: parsed.data.merchant,
          purchase_date: parsed.data.purchase_date,
          purchase_price_cents: Math.round(parsed.data.purchase_price * 100),
          currency: parsed.data.currency,
          warranty_expiry_date: parsed.data.warranty_expiry_date,
          return_window_end: parsed.data.return_window_end || null,
          notes: parsed.data.notes || null,
        };

        let saved: ApiWarranty;
        if (drawer.mode === "edit" && drawer.warranty) {
          saved = await apiFetch<ApiWarranty>(`/api/v1/warranties/${drawer.warranty.id}`, {
            method: "PATCH",
            body: JSON.stringify(body),
          });
        } else {
          saved = await apiFetch<ApiWarranty>("/api/v1/warranties", {
            method: "POST",
            body: JSON.stringify(body),
          });
        }

        if (receiptFile) {
          const fd = new FormData();
          fd.append("file", receiptFile);
          await apiFetch(`/api/v1/warranties/${saved.id}/receipt`, {
            method: "POST",
            body: fd,
          });
        }
        pushToast(
          drawer.mode === "edit" ? "Warranty updated" : "Warranty archived",
          receiptFile ? `${saved.item_name} with receipt uploaded.` : saved.item_name,
          "success"
        );
      } else {
        const parsed = documentSchema.safeParse({
          doc_title: docTitle,
          doc_type: docType,
          issuer,
          identifier_masked: identifierMask,
          expiry_date: expiryDate,
          renewal_url: renewalUrl || null,
          notes: docNotes || null,
        });
        if (!parsed.success) {
          setErrors(mapZodIssues(parsed.error.issues));
          setSaving(false);
          return;
        }
        const body = {
          doc_title: parsed.data.doc_title,
          doc_type: parsed.data.doc_type,
          issuer: parsed.data.issuer,
          identifier_masked: parsed.data.identifier_masked,
          expiry_date: parsed.data.expiry_date,
          renewal_url: parsed.data.renewal_url || null,
          notes: parsed.data.notes || null,
        };
        if (drawer.mode === "edit" && drawer.document) {
          await apiFetch(`/api/v1/documents/${drawer.document.id}`, {
            method: "PATCH",
            body: JSON.stringify(body),
          });
          pushToast("Document updated", body.doc_title, "success");
        } else {
          await apiFetch("/api/v1/documents", {
            method: "POST",
            body: JSON.stringify(body),
          });
          pushToast("Document tracked", body.doc_title, "success");
        }
      }

      await invalidateVault();
      closeDrawer();
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError({
          message: err.message,
          isPlanLimit: err.status === 402 || err.code === "FREE_PLAN_LIMIT_REACHED",
        });
      } else {
        setApiError({ message: "Could not save record. Please try again." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (drawer.mode !== "edit") return;
    setSaving(true);
    try {
      if (entityType === "subscription" && drawer.subscription) {
        await apiFetch(`/api/v1/subscriptions/${drawer.subscription.id}`, { method: "DELETE" });
      } else if (entityType === "warranty" && drawer.warranty) {
        await apiFetch(`/api/v1/warranties/${drawer.warranty.id}`, { method: "DELETE" });
      } else if (entityType === "document" && drawer.document) {
        await apiFetch(`/api/v1/documents/${drawer.document.id}`, { method: "DELETE" });
      }
      await invalidateVault();
      pushToast("Record removed");
      closeDrawer();
    } catch (err) {
      setApiError({ message: err instanceof ApiError ? err.message : "Failed to delete record." });
    } finally {
      setSaving(false);
    }
  }

  const heading =
    drawer.mode === "edit"
      ? `Edit ${entityType === "subscription" ? "Subscription" : entityType === "warranty" ? "Warranty" : "Document"}`
      : "Add Vault Record";

  return (
    <Drawer
      open={drawer.open}
      onClose={closeDrawer}
      title={heading}
      subtitle="Validated with Zod and saved directly to PostgreSQL."
      footer={
        <>
          <div>
            {drawer.mode === "edit" && (
              <Button variant="danger" size="sm" onClick={handleDelete} disabled={saving}>
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={closeDrawer} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" form="vault-record-form" disabled={saving}>
              {saving ? "Saving..." : drawer.mode === "edit" ? "Save changes" : "Save record"}
            </Button>
          </div>
        </>
      }
    >
      <form id="vault-record-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        {drawer.mode === "create" && (
          <div className="grid grid-cols-3 border border-hairline rounded-control bg-canvas p-0.5 gap-0.5">
            {(
              [
                { key: "subscription", label: "Subscription" },
                { key: "warranty", label: "Warranty" },
                { key: "document", label: "Document" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setEntityType(opt.key);
                  setErrors({});
                  setApiError(null);
                }}
                className={cn(
                  "py-2 text-[12.5px] font-medium rounded-[4px] transition-colors",
                  entityType === opt.key
                    ? "bg-surface text-brand border border-hairline shadow-hairline"
                    : "text-ink-secondary hover:text-ink-primary"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {apiError && (
          <div className="space-y-2">
            <ErrorBanner
              title={apiError.isPlanLimit ? "Free Starter limit reached" : "Save failed"}
              message={apiError.message}
            />
            {apiError.isPlanLimit && (
              <Link
                href="/app/billing"
                onClick={closeDrawer}
                className="inline-block text-[12.5px] font-medium text-brand hover:underline"
              >
                Upgrade plan in Billing &amp; Export →
              </Link>
            )}
          </div>
        )}

        {entityType === "subscription" && (
          <div className="space-y-4">
            <div>
              <FieldLabel htmlFor="sub-vendor">Vendor / Service</FieldLabel>
              <Input
                id="sub-vendor"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="e.g., 1Password, Adobe, Linear"
                error={Boolean(errors.vendor_name)}
              />
              <FieldError message={errors.vendor_name} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="sub-cat">Category</FieldLabel>
                <Select id="sub-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option>Software</option>
                  <option>Productivity</option>
                  <option>Infrastructure</option>
                  <option>Security</option>
                  <option>Cloud Storage</option>
                  <option>Publications</option>
                  <option>Media</option>
                  <option>Health</option>
                  <option>Household</option>
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="sub-amount" hint="USD">
                  Amount
                </FieldLabel>
                <Input
                  id="sub-amount"
                  type="number"
                  step="0.01"
                  className="tabular-mono"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  error={Boolean(errors.amount)}
                />
                <FieldError message={errors.amount} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="sub-cycle">Billing cycle</FieldLabel>
                <Select
                  id="sub-cycle"
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                  <option value="trial">Free Trial</option>
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="sub-status">Status</FieldLabel>
                <Select
                  id="sub-status"
                  value={subStatus}
                  onChange={(e) => setSubStatus(e.target.value as SubscriptionStatus)}
                >
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="canceled">Canceled</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="sub-date">Next billing date</FieldLabel>
                <Input
                  id="sub-date"
                  type="date"
                  className="tabular-mono"
                  value={nextBillingDate}
                  onChange={(e) => setNextBillingDate(e.target.value)}
                  error={Boolean(errors.next_billing_date)}
                />
                <FieldError message={errors.next_billing_date} />
              </div>
              <div>
                <FieldLabel htmlFor="sub-trial" hint="Optional">
                  Trial end date
                </FieldLabel>
                <Input
                  id="sub-trial"
                  type="date"
                  className="tabular-mono"
                  value={trialEndDate}
                  onChange={(e) => setTrialEndDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="sub-cancel" hint="Optional">
                Cancellation URL
              </FieldLabel>
              <Input
                id="sub-cancel"
                type="url"
                value={cancelUrl}
                onChange={(e) => setCancelUrl(e.target.value)}
                placeholder="https://vendor.com/settings/billing"
              />
            </div>

            <div>
              <FieldLabel htmlFor="sub-notes">Notes</FieldLabel>
              <Textarea
                id="sub-notes"
                value={subNotes}
                onChange={(e) => setSubNotes(e.target.value)}
                placeholder="Notice period or downgrade instructions..."
              />
            </div>
          </div>
        )}

        {entityType === "warranty" && (
          <div className="space-y-4">
            <div>
              <FieldLabel htmlFor="war-name">Item name</FieldLabel>
              <Input
                id="war-name"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder='e.g., MacBook Pro 14" M4 Pro'
                error={Boolean(errors.item_name)}
              />
              <FieldError message={errors.item_name} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="war-brand">Brand</FieldLabel>
                <Input
                  id="war-brand"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Apple Inc."
                />
              </div>
              <div>
                <FieldLabel htmlFor="war-model" hint="Optional">
                  Model number
                </FieldLabel>
                <Input
                  id="war-model"
                  className="tabular-mono"
                  value={modelNumber}
                  onChange={(e) => setModelNumber(e.target.value)}
                  placeholder="MX2H3LL/A"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="war-serial">Serial number</FieldLabel>
                <Input
                  id="war-serial"
                  className="tabular-mono"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="C02YW49PQ05D"
                  error={Boolean(errors.serial_number)}
                />
                <FieldError message={errors.serial_number} />
              </div>
              <div>
                <FieldLabel htmlFor="war-merchant">Merchant</FieldLabel>
                <Input
                  id="war-merchant"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  placeholder="Apple Store / Best Buy"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="war-price" hint="USD">
                  Purchase price
                </FieldLabel>
                <Input
                  id="war-price"
                  type="number"
                  step="0.01"
                  className="tabular-mono"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  placeholder="1299.00"
                  error={Boolean(errors.purchase_price)}
                />
                <FieldError message={errors.purchase_price} />
              </div>
              <div>
                <FieldLabel htmlFor="war-pdate">Purchase date</FieldLabel>
                <Input
                  id="war-pdate"
                  type="date"
                  className="tabular-mono"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="war-edate">Warranty expiry</FieldLabel>
                <Input
                  id="war-edate"
                  type="date"
                  className="tabular-mono"
                  value={warrantyExpiryDate}
                  onChange={(e) => setWarrantyExpiryDate(e.target.value)}
                  error={Boolean(errors.warranty_expiry_date)}
                />
                <FieldError message={errors.warranty_expiry_date} />
              </div>
              <div>
                <FieldLabel htmlFor="war-rdate" hint="Optional">
                  Return cutoff
                </FieldLabel>
                <Input
                  id="war-rdate"
                  type="date"
                  className="tabular-mono"
                  value={returnWindowEnd}
                  onChange={(e) => setReturnWindowEnd(e.target.value)}
                />
              </div>
            </div>

            <div>
              <FieldLabel hint="PNG / JPEG / PDF · max 10 MB">Receipt evidence</FieldLabel>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) setReceiptFile(f);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
                }}
                className={cn(
                  "border border-dashed rounded-control p-4 text-center cursor-pointer transition-colors",
                  dragActive
                    ? "border-brand bg-brand-tint"
                    : "border-border-strong bg-canvas hover:border-brand"
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setReceiptFile(f);
                  }}
                />
                <Upload className="w-5 h-5 text-brand mx-auto mb-1.5" />
                <p className="text-[13px] font-medium text-ink-primary">
                  Drop receipt file here, or click to browse
                </p>
                <p className="text-[11.5px] text-ink-muted mt-0.5 tabular-mono">
                  Server verifies magic bytes · randomized UUID storage key
                </p>
              </div>

              {(receiptFile || drawer.warranty?.receipt_storage_key) && (
                <div className="mt-2.5 px-3 py-2 border border-hairline rounded-control bg-surface flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-brand shrink-0" />
                    <span className="tabular-mono text-[12px] text-ink-primary truncate">
                      {receiptFile ? receiptFile.name : drawer.warranty?.receipt_storage_key}
                    </span>
                  </span>
                  {receiptFile && (
                    <button
                      type="button"
                      onClick={() => setReceiptFile(null)}
                      className="text-ink-muted hover:text-status-urgentText p-0.5"
                      aria-label="Clear selected receipt"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="war-notes">Claim / inspection notes</FieldLabel>
              <Textarea
                id="war-notes"
                value={warNotes}
                onChange={(e) => setWarNotes(e.target.value)}
                placeholder="Extended protection rider terms or defects observed..."
              />
            </div>
          </div>
        )}

        {entityType === "document" && (
          <div className="space-y-4">
            <div>
              <FieldLabel htmlFor="doc-title">Document title</FieldLabel>
              <Input
                id="doc-title"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="e.g., US Passport Book, Auto Insurance"
                error={Boolean(errors.doc_title)}
              />
              <FieldError message={errors.doc_title} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="doc-type">Document type</FieldLabel>
                <Select
                  id="doc-type"
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as DocumentType)}
                >
                  <option value="passport">Passport</option>
                  <option value="insurance">Insurance</option>
                  <option value="license">License</option>
                  <option value="lease">Lease</option>
                  <option value="domain">Domain</option>
                  <option value="other">Other</option>
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="doc-expiry">Expiry date</FieldLabel>
                <Input
                  id="doc-expiry"
                  type="date"
                  className="tabular-mono"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  error={Boolean(errors.expiry_date)}
                />
                <FieldError message={errors.expiry_date} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="doc-issuer">Issuer</FieldLabel>
                <Input
                  id="doc-issuer"
                  value={issuer}
                  onChange={(e) => setIssuer(e.target.value)}
                  placeholder="GEICO / U.S. Dept. of State"
                />
              </div>
              <div>
                <FieldLabel htmlFor="doc-mask">Masked reference</FieldLabel>
                <Input
                  id="doc-mask"
                  className="tabular-mono"
                  value={identifierMask}
                  onChange={(e) => setIdentifierMask(e.target.value)}
                  placeholder="POL-****-4419"
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="doc-url" hint="Optional">
                Renewal URL
              </FieldLabel>
              <Input
                id="doc-url"
                type="url"
                value={renewalUrl}
                onChange={(e) => setRenewalUrl(e.target.value)}
                placeholder="https://issuer.gov/renew"
              />
            </div>

            <div>
              <FieldLabel htmlFor="doc-notes">Notes</FieldLabel>
              <Textarea
                id="doc-notes"
                value={docNotes}
                onChange={(e) => setDocNotes(e.target.value)}
                placeholder="Required renewal documents or notice deadlines..."
              />
            </div>
          </div>
        )}
      </form>
    </Drawer>
  );
}
