"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { ClearlineLogo } from "@/components/brand/ClearlineLogo";
import { Button } from "@/components/ui/Button";
import { FieldError, FieldLabel, Input } from "@/components/ui/FormFields";
import { ErrorBanner } from "@/components/ui/StatePrimitives";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/constants";
import { loginSchema, registerSchema } from "@/lib/schemas";
import { cn } from "@/lib/cn";

export function AuthScreen({ defaultMode = "login" }: { defaultMode?: "login" | "register" }) {
  const router = useRouter();
  const { user, isLoading, login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">(defaultMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && user) {
      router.replace("/app");
    }
  }, [isLoading, user, router]);

  function mapZodIssues(
    issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>
  ): Record<string, string> {
    const errs: Record<string, string> = {};
    for (const issue of issues) {
      errs[String(issue.path[0])] = issue.message;
    }
    return errs;
  }

  async function runSubmit(action: () => Promise<void>, fallbackMessage: string) {
    setSubmitting(true);
    try {
      await action();
      router.push("/app");
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : fallbackMessage);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const isLogin = mode === "login";
    const schema = isLogin ? loginSchema : registerSchema;
    const payload = isLogin ? { email, password } : { full_name: fullName, email, password };
    const fallbackMessage = isLogin
      ? "Unable to sign in right now."
      : "Unable to create account right now.";

    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      setFieldErrors(mapZodIssues(parsed.error.issues));
      return;
    }

    await runSubmit(async () => {
      if ("full_name" in parsed.data && typeof parsed.data.full_name === "string") {
        await register({
          email: parsed.data.email,
          password: parsed.data.password,
          full_name: parsed.data.full_name,
        });
      } else {
        await login(parsed.data.email, parsed.data.password);
      }
    }, fallbackMessage);
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <header className="h-16 bg-surface border-b border-hairline">
        <div className="max-w-[1200px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <Link href="/" aria-label="Clearline home">
            <ClearlineLogo />
          </Link>
          <Link
            href="/"
            className="text-[13px] font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to overview
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[440px] bg-surface border border-hairline rounded-panel shadow-hairline overflow-hidden">
          <div className="p-6 sm:p-8 border-b border-hairline">
            <p className="tabular-mono text-[11px] uppercase tracking-[0.08em] font-medium text-brand mb-2">
              ENCRYPTED VAULT ACCESS
            </p>
            <h1 className="text-[22px] font-semibold text-ink-primary tracking-[-0.02em]">
              {mode === "login" ? "Sign in to Clearline" : "Create your Clearline vault"}
            </h1>
            <p className="text-[13.5px] text-ink-secondary mt-1.5 leading-relaxed">
              {mode === "login"
                ? "Enter your credentials to open your personal and household obligation ledger."
                : "Start on Free Starter (up to 5 tracked obligations) with zero bank credentials."}
            </p>

            <div className="grid grid-cols-2 border border-hairline rounded-control bg-canvas p-0.5 gap-0.5 mt-5">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setFormError(null);
                  setFieldErrors({});
                }}
                className={cn(
                  "py-1.5 text-[12.5px] font-medium rounded-[4px] transition-colors",
                  mode === "login"
                    ? "bg-surface text-brand border border-hairline shadow-hairline"
                    : "text-ink-secondary hover:text-ink-primary"
                )}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setFormError(null);
                  setFieldErrors({});
                }}
                className={cn(
                  "py-1.5 text-[12.5px] font-medium rounded-[4px] transition-colors",
                  mode === "register"
                    ? "bg-surface text-brand border border-hairline shadow-hairline"
                    : "text-ink-secondary hover:text-ink-primary"
                )}
              >
                Create account
              </button>
            </div>

            {formError && (
              <div className="mt-4">
                <ErrorBanner
                  title={mode === "login" ? "Authentication failed" : "Registration failed"}
                  message={formError}
                />
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              {mode === "register" && (
                <div>
                  <FieldLabel htmlFor="auth-fullname">Full name</FieldLabel>
                  <Input
                    id="auth-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Elena Novak"
                    error={Boolean(fieldErrors.full_name)}
                  />
                  <FieldError message={fieldErrors.full_name} />
                </div>
              )}

              <div>
                <FieldLabel htmlFor="auth-email">Email address</FieldLabel>
                <Input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  error={Boolean(fieldErrors.email)}
                />
                <FieldError message={fieldErrors.email} />
              </div>

              <div>
                <FieldLabel htmlFor="auth-password" hint="Argon2id">
                  Password
                </FieldLabel>
                <Input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "register"
                      ? `Minimum ${PASSWORD_MIN} characters`
                      : "Enter your password"
                  }
                  minLength={mode === "register" ? PASSWORD_MIN : undefined}
                  maxLength={PASSWORD_MAX}
                  error={Boolean(fieldErrors.password)}
                />
                <FieldError message={fieldErrors.password} />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full mt-2"
                disabled={submitting}
              >
                {submitting
                  ? mode === "login"
                    ? "Signing in..."
                    : "Creating vault..."
                  : mode === "login"
                    ? "Sign in"
                    : "Create Vault"}
              </Button>
            </form>
          </div>

          <div className="px-6 py-3.5 bg-canvas flex items-center gap-2 text-[11.5px] text-ink-muted tabular-mono">
            <Lock className="w-3.5 h-3.5 text-brand shrink-0" />
            <span>Argon2id · Rotating HttpOnly sessions · Zero bank links</span>
          </div>
        </div>
      </main>
    </div>
  );
}
