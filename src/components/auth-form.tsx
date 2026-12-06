"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { safeReturnPath } from "@/lib/auth-path";
// Field structure adapted from PrebuiltUI Form: https://21st.dev/@prebuiltui/components/form-1
export function AuthForm({
  mode = "login",
  next = "/",
  configured = true,
  initialMessage = "",
}: {
  mode?: "login" | "recover" | "reset";
  next?: string;
  configured?: boolean;
  initialMessage?: string;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(initialMessage),
    [show, setShow] = useState(false);
  const [success, setSuccess] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    const values = new FormData(e.currentTarget);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: values.get("email") ?? undefined,
          password: values.get("password") ?? undefined,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw Error(body.error);
      if (mode === "recover") {
        setSuccess(true);
        setMessage(body.message);
      } else {
        window.location.assign(mode === "reset" ? "/" : safeReturnPath(next));
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main" className="auth-screen">
      <div className="auth-forest" aria-hidden="true" />
      <section className="auth-card panel">
        <Link href="/login" className="brand">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path
              d="M5 25L14 7M18 25L27 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
            />
          </svg>
          <span>
            HAMID <b>OS</b>
          </span>
        </Link>
        <div className="auth-heading">
          <LockKeyhole size={24} />
          <h1>
            {mode === "login"
              ? "Welcome back, Hamid."
              : mode === "recover"
                ? "Reset your password."
                : "A fresh start."}
          </h1>
          <p>
            {mode === "login"
              ? "Your space to focus, build, and move forward."
              : mode === "recover"
                ? "Enter your founder email to receive a secure recovery link."
                : "Choose a new password for your private workspace."}
          </p>
        </div>
        {!configured ? (
          <p role="status">
            Sign in is being configured. Please try again shortly.
          </p>
        ) : (
          <form onSubmit={submit}>
            {mode !== "reset" && (
              <label htmlFor="auth-email">
                Email
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Your founder email"
                  required
                  disabled={busy || success}
                />
              </label>
            )}
            {mode !== "recover" && (
              <label htmlFor="auth-password">
                Password
                <div className="auth-password">
                  <input
                    id="auth-password"
                    name="password"
                    type={show ? "text" : "password"}
                    autoComplete={
                      mode === "reset" ? "new-password" : "current-password"
                    }
                    minLength={mode === "reset" ? 12 : 1}
                    maxLength={200}
                    required
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={show ? "Hide password" : "Show password"}
                    onClick={() => setShow(!show)}
                  >
                    {show ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>
            )}
            {message && (
              <p className="auth-message" role={success ? "status" : "alert"}>
                {message}
              </p>
            )}
            <button className="primary auth-submit" disabled={busy || success}>
              {busy
                ? "Please wait…"
                : mode === "login"
                  ? "Enter your workspace"
                  : mode === "recover"
                    ? "Send recovery link"
                    : "Save new password"}
              <ArrowRight size={18} />
            </button>
          </form>
        )}
        {mode === "login" ? (
          <Link className="auth-link" href="/auth/forgot">
            Forgot password?
          </Link>
        ) : (
          <Link className="auth-link" href="/login">
            Back to sign in
          </Link>
        )}
        <small className="auth-note">
          A private workspace. By invitation only.
        </small>
      </section>
      <p className="auth-quote">Small wins. Bigger vision.</p>
    </main>
  );
}
