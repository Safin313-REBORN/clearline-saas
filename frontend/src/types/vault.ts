export type BillingCycle = "monthly" | "annual" | "quarterly" | "trial";
export type SubscriptionStatus = "active" | "trial" | "cancel_scheduled" | "canceled";
export type HouseholdRole = "Owner" | "Co-Admin" | "Member" | "Auditor";
export type VaultUIMode = "ready" | "loading" | "empty" | "error";

export interface SubscriptionRecord {
  id: string;
  vendor: string;
  planName: string;
  category: string;
  amount: number;
  cycle: BillingCycle;
  nextBillingDate: string; // YYYY-MM-DD
  status: SubscriptionStatus;
  paymentMethodLabel: string;
  alertStages: Array<30 | 14 | 7 | 1>;
  autoRenew: boolean;
  owner: string;
  cancellationUrl?: string;
  notes?: string;
}

export interface ReceiptFile {
  name: string;
  sizeBytes: number;
  mimeType: string;
  dataUrl?: string;
  uploadedAt: string;
}

export interface WarrantyRecord {
  id: string;
  productName: string;
  manufacturer: string;
  category: string;
  merchant: string;
  serialNumber: string;
  orderNumber: string;
  purchaseDate: string; // YYYY-MM-DD
  purchasePrice: number;
  returnWindowEnd: string; // YYYY-MM-DD
  warrantyExpiryDate: string; // YYYY-MM-DD
  coverageType: "Manufacturer" | "Extended" | "Accidental";
  claimStatus: "active" | "claim_filed" | "expired";
  owner: string;
  receipt?: ReceiptFile;
  notes?: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  docType: "Passport" | "Insurance" | "Lease" | "License" | "Tax & Legal" | "Permit";
  issuer: string;
  identifierMask: string; // Masked ref ID, e.g. "US-****-8492"
  issueDate: string;
  expiryDate: string; // YYYY-MM-DD
  leadTimeDays: number;
  holder: string;
  scope: "Personal" | "Household";
  annualCost?: number;
  status: "valid" | "renewal_in_progress" | "renewed";
  notes?: string;
}

export interface HouseholdMember {
  id: string;
  name: string;
  email: string;
  role: HouseholdRole;
  vaultScope: "Full Vault" | "Household Only" | "Read-Only Audit";
  lastActiveDate: string;
  mfaEnabled: boolean;
  status: "active" | "invited";
}

export interface AlertChannelConfig {
  email: boolean;
  sms: boolean;
  calendarIcs: boolean;
}

export interface AlertCategoryRule {
  id: "subscriptions" | "trials" | "warranties" | "documents";
  label: string;
  description: string;
  stages: {
    d30: boolean;
    d14: boolean;
    d7: boolean;
    d1: boolean;
  };
  channels: AlertChannelConfig;
}

export interface UnifiedDeadline {
  id: string;
  recordId: string;
  source: "subscription" | "warranty" | "document";
  title: string;
  subtitle: string;
  dueDate: string;
  daysRemaining: number;
  amount: number | null;
  actionLabel: string;
  reference: string;
  isResolved: boolean;
}

export interface ToastMessage {
  id: string;
  title: string;
  detail?: string;
  variant: "default" | "success" | "danger";
}

export interface VaultData {
  subscriptions: SubscriptionRecord[];
  warranties: WarrantyRecord[];
  documents: DocumentRecord[];
  members: HouseholdMember[];
  alertRules: AlertCategoryRule[];
}
