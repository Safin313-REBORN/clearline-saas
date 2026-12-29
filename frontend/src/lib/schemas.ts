import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/constants";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const registerSchema = z.object({
  full_name: z.string().trim().min(1, "Full name is required.").max(160),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters.`)
    .max(PASSWORD_MAX),
  currency: z.string().trim().length(3).default("USD"),
});

export const subscriptionSchema = z.object({
  vendor_name: z.string().trim().min(1, "Vendor name is required.").max(160),
  category: z.string().trim().min(1).max(80).default("Software"),
  amount: z.coerce.number().min(0, "Amount must be 0 or greater.").max(1000000),
  currency: z.string().trim().length(3).default("USD"),
  billing_cycle: z.enum(["monthly", "quarterly", "yearly", "trial"]),
  next_billing_date: z.string().min(10, "Cutoff date is required."),
  trial_end_date: z.string().optional().nullable(),
  auto_renew: z.boolean().default(true),
  status: z.enum(["active", "paused", "canceled"]).default("active"),
  cancel_url: z.string().trim().max(500).optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const warrantySchema = z.object({
  item_name: z.string().trim().min(1, "Item name is required.").max(200),
  brand: z.string().trim().max(120).default(""),
  model_number: z.string().trim().max(120).optional().nullable(),
  serial_number: z.string().trim().min(1, "Serial number is required.").max(120),
  merchant: z.string().trim().max(160).default(""),
  purchase_date: z.string().min(10, "Purchase date is required."),
  purchase_price: z.coerce.number().positive("Purchase price must be greater than 0.").max(10000000),
  currency: z.string().trim().length(3).default("USD"),
  warranty_expiry_date: z.string().min(10, "Warranty expiry date is required."),
  return_window_end: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const documentSchema = z.object({
  doc_title: z.string().trim().min(1, "Document title is required.").max(200),
  doc_type: z.enum(["passport", "insurance", "license", "lease", "domain", "other"]),
  issuer: z.string().trim().max(160).default(""),
  identifier_masked: z.string().trim().max(80).default(""),
  expiry_date: z.string().min(10, "Expiry date is required."),
  renewal_url: z.string().trim().max(500).optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});
