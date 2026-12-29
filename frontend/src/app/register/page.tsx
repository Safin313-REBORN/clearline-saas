import type { Metadata } from "next";
import { AuthScreen } from "@/components/auth/AuthScreen";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Create your Clearline encrypted vault to track subscriptions, free-trial deadlines, warranties, and critical documents.",
  alternates: { canonical: "/register" },
};

export default function RegisterPage() {
  return <AuthScreen defaultMode="register" />;
}
