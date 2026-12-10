"use client";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/auth-shell";
import { Icon } from "@/components/ll-icons";
import { apiRequest, saveTokens, getAccessToken, clearTokens } from "@/lib/api";
import { postAuthDestination } from "@/lib/device";

export default function LoginPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const token = getAccessToken();
    if (token) {
      apiRequest("/auth/me/", {}, true)
        .then(() => { if (active) router.replace(postAuthDestination()); })
        .catch(() => { clearTokens(); });
    }
    return () => { active = false; };
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      const tokens = await apiRequest<{ access: string; refresh: string }>("/auth/token/", {
        method: "POST",
        body: JSON.stringify({ email: data.get("email"), password: data.get("password") }),
      });
      saveTokens(tokens.access, tokens.refresh);
      router.push(postAuthDestination());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Check your details.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell active="signin">
      <form onSubmit={submit} className="ll-auth-form">
        <header className="ll-stack" style={{ gap: 6 }}>
          <h2 className="ll-headline-md">Sign in to LiveLearn</h2>
          <p className="ll-body ll-muted">Enter your email and password to open your classrooms.</p>
        </header>

        {error && <div className="ll-alert ll-alert-error" role="alert">{error}</div>}

        <div className="ll-field">
          <label htmlFor="login-email">Email address</label>
          <input id="login-email" name="email" type="email" autoComplete="username" inputMode="email" className="ll-input" placeholder="you@example.com" required />
        </div>

        <div className="ll-field">
          <label htmlFor="login-password">Password</label>
          <div className="ll-input-wrap">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className="ll-input"
              placeholder="Enter your password"
              required
            />
            <button
              type="button"
              className="ll-pw-toggle"
              onClick={() => setShowPassword(value => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <button className="ll-btn ll-btn-primary ll-btn-wide" type="submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
          {!busy && <Icon name="arrow" />}
        </button>
      </form>
    </AuthShell>
  );
}
