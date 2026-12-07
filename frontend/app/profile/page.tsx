"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type User = {
  email: string;
  phone_number: string;
  first_name: string;
  last_name: string;
  role: string;
};

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("Loading your profile…");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!getAccessToken()) {
      setMessage("Please sign in to edit your profile.");
      return;
    }
    apiRequest<User>("/auth/me/", {}, true).then((data) => {
      setUser(data);
      setFirstName(data.first_name || "");
      setLastName(data.last_name || "");
      setPhone(data.phone_number || "");
      setMessage("");
    }).catch((error) => {
      clearTokens();
      setMessage(error.message || "Unable to load your profile. Please sign in again.");
    });
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const updated = await apiRequest<User>("/auth/me/", {
        method: "PATCH",
        body: JSON.stringify({ first_name: firstName.trim(), last_name: lastName.trim(), phone_number: phone.trim() }),
      }, true);
      setUser(updated);
      setMessage("Your profile has been updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  }

  return <><SiteHeader /><main className="page-shell narrow">
    <div className="page-kicker">ACCOUNT SETTINGS</div>
    <h1 className="page-title">Edit your profile</h1>
    {message && <div className="notice" role="status">{message}</div>}
    {user && <form className="panel" onSubmit={saveProfile} style={{ display: "grid", gap: 16 }}>
      <div><label htmlFor="firstName">First name</label><input id="firstName" className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" /></div>
      <div><label htmlFor="lastName">Last name</label><input id="lastName" className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" /></div>
      <div><label htmlFor="phone">Phone number</label><input id="phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required /></div>
      <div><label>Email address</label><input className="input" value={user.email} disabled /><small className="muted">Email address and account role cannot be changed here.</small></div>
      <button className="button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
      <Link href="/dashboard">Back to dashboard</Link>
    </form>}
  </main><SiteFooter /></>;
}
