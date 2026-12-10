"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { clearTokens } from "@/lib/api";
import { Icon, type IconName } from "@/components/ll-icons";

type ActivePage = "home" | "classes" | "live" | "profile" | "teacher" | "admin";

type AppShellProps = {
  active: ActivePage;
  title: string;
  liveCount?: number;
  user?: { name: string; role: string; initials: string } | null;
  children: ReactNode;
};

const baseNav: { key: ActivePage; href: string; label: string; icon: IconName }[] = [
  { key: "home", href: "/dashboard", label: "Home", icon: "home" },
  { key: "classes", href: "/courses", label: "Classes", icon: "school" },
  { key: "live", href: "/live-lessons", label: "Live", icon: "broadcast" },
  { key: "profile", href: "/profile", label: "Profile", icon: "person" },
];

export default function AppShell({ active, title, liveCount = 0, user, children }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const router = useRouter();

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem("ll_sidebar_collapsed") === "1");
    } catch {
      // Ignore storage access failures (private mode, etc.).
    }
  }, []);

  function toggleSidebar() {
    setCollapsed(value => {
      const next = !value;
      try {
        window.localStorage.setItem("ll_sidebar_collapsed", next ? "1" : "0");
      } catch {
        // Ignore storage access failures.
      }
      return next;
    });
  }

  const isTeacher = user?.role === "Teacher";
  const isAdmin = user?.role === "Administrator";

  const nav: { key: ActivePage; href: string; label: string; icon: IconName }[] = [
    ...baseNav,
    ...(isTeacher ? [{ key: "teacher" as const, href: "/lecturer", label: "Teacher workspace", icon: "video" as IconName }] : []),
    ...(isAdmin ? [{ key: "admin" as const, href: "/admin-dashboard", label: "Admin", icon: "shield" as IconName }] : []),
  ];

  function signOut() {
    clearTokens();
    router.push("/");
  }

  return (
    <div className="ll-app">
      <aside className={`ll-sidebar${collapsed ? " is-collapsed" : ""}`}>
        <div className="ll-sidebar-top">
          <div className="ll-sidebar-brand">
            <Link className="ll-brand" href="/dashboard" aria-label="LiveLearn home">
              <span className="ll-brand-mark" aria-hidden="true">
                <Icon name="book" />
              </span>
              <span className="ll-brand-name">LiveLearn</span>
            </Link>
            <button
              className="ll-sidebar-toggle"
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              onClick={() => toggleSidebar()}
            >
              <Icon name={collapsed ? "chevronRight" : "chevronLeft"} size={18} />
            </button>
          </div>

          <Link
            className="ll-btn ll-btn-primary ll-btn-sm ll-sidebar-start"
            href={isTeacher ? "/lecturer" : "/live-lessons"}
          >
            <Icon name={isTeacher ? "add" : "play"} />
            <span className="ll-btn-text">{isTeacher ? "Start a lesson" : "Join a live lesson"}</span>
          </Link>

          <nav className="ll-sidebar-nav" aria-label="Sidebar navigation">
            {nav.map(item => (
              <Link
                key={item.key}
                href={item.href}
                className={`ll-sidebar-link${active === item.key ? " is-active" : ""}`}
                aria-current={active === item.key ? "page" : undefined}
                title={item.label}
              >
                <Icon name={item.icon} />
                <span className="ll-sidebar-label">{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>

        <div className="ll-sidebar-foot">
          {user && (
            <Link className="ll-sidebar-user" href="/profile">
              <span className="ll-avatar">{user.initials}</span>
              <span className="ll-sidebar-user-copy">
                <strong>{user.name}</strong>
                <span>{user.role}</span>
              </span>
            </Link>
          )}
          <button className="ll-btn ll-btn-ghost ll-btn-sm" type="button" onClick={signOut}>
            <Icon name="person" />
            <span className="ll-btn-text">Sign out</span>
          </button>
        </div>
      </aside>

      <div className="ll-main">
        <header className="ll-topbar">
          <span className="ll-topbar-title">{title}</span>
          <div className="ll-row">
            <Link className="ll-chip" href="/live-lessons">
              <Icon name="broadcast" />
              <span>{liveCount > 0 ? `${liveCount} live now` : "Live classrooms"}</span>
            </Link>
            {user && (
              <Link className="ll-avatar" href="/profile" aria-label="Open profile">
                {user.initials}
              </Link>
            )}
          </div>
        </header>
        <main className="ll-content">{children}</main>
      </div>
    </div>
  );
}
