"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type SubscriptionAccess = { has_access: boolean; is_vip: boolean; subscription: { starts_on: string; ends_on: string; status: string } | null };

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
  const [subscription, setSubscription] = useState<SubscriptionAccess | null>(null);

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
      apiRequest<SubscriptionAccess>("/payments/subscription/status/", {}, true)
        .then(setSubscription)
        .catch(() => setSubscription({ has_access: false, is_vip: false, subscription: null }));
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

  const initials = [firstName, lastName].filter(Boolean).map((part) => part[0]).join("").toUpperCase() || "U";

  return <><SiteHeader /><main className="profile-page-shell">
    <div className="profile-page-heading">
      <div>
        <div className="page-kicker">ACCOUNT SETTINGS</div>
        <h1 className="profile-page-title">Your profile<span>.</span></h1>
        <p>Manage your personal details and keep your LiveLearn account up to date.</p>
      </div>
      <Link className="profile-back-link" href="/dashboard">← <span>Workspace</span></Link>
    </div>

    {message && <div className={message.includes("updated") ? "profile-feedback success" : "profile-feedback"} role="status">{message}</div>}

    {user && <div className="profile-layout">
      <aside className="profile-summary-card">
        <div className="profile-avatar-large">{initials}</div>
        <h2>{[firstName, lastName].filter(Boolean).join(" ") || "Your name"}</h2>
        <p>{user.email}</p>
        <span className="profile-role-chip">{user.role}</span>
        <div className="profile-summary-divider" />
        <div className="profile-summary-detail"><span>Account</span><strong>Active</strong></div>
        <div className="profile-summary-detail"><span>Role</span><strong>{user.role}</strong></div>
        {user.role === "student" && <>
          <div className="profile-summary-divider" />
          <div className="profile-summary-detail"><span>Subscription</span><strong style={{ color: subscription?.has_access ? "#16A6E8" : "#D97706" }}>{subscription ? (subscription.has_access ? (subscription.is_vip ? "VIP access" : "Subscribed") : "Not subscribed") : "Checking…"}</strong></div>
          {subscription?.subscription && <small>Valid {subscription.subscription.starts_on} – {subscription.subscription.ends_on}</small>}
          {!subscription?.has_access && subscription && <Link className="button" href="/subscription" style={{ marginTop: 12 }}>View subscription options</Link>}
        </>}
        <small>Your email and account role are managed securely and cannot be changed here.</small>
      </aside>

      <form className="profile-edit-card" onSubmit={saveProfile}>
        <div className="profile-edit-heading">
          <div className="profile-edit-icon">✎</div>
          <div><h2>Personal information</h2><p>These details help identify you across your classes.</p></div>
        </div>

        <div className="profile-fields-grid">
          <div className="profile-field">
            <label htmlFor="firstName">First name</label>
            <input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" placeholder="Enter your first name" />
          </div>
          <div className="profile-field">
            <label htmlFor="lastName">Last name</label>
            <input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" placeholder="Enter your last name" />
          </div>
          <div className="profile-field profile-field-full">
            <label htmlFor="phone">Phone number</label>
            <input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="e.g. +256 700 000 000" required />
            <small>Use a number where you can be reached.</small>
          </div>
          <div className="profile-field profile-field-full">
            <label htmlFor="email">Email address</label>
            <div className="profile-readonly-field"><span>✉</span><input id="email" value={user.email} disabled /><b>Verified account</b></div>
            <small>Email address cannot be edited from this page.</small>
          </div>
        </div>

        <div className="profile-form-footer">
          <span>Your changes are saved to your account.</span>
          <button className="profile-save-button" type="submit" disabled={saving}>{saving ? "Saving changes…" : "Save changes"} <span aria-hidden="true">→</span></button>
        </div>
      </form>
    </div>}
  </main><SiteFooter /></>;
}
