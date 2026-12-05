"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { startSessionActivityTracking } from "@/lib/api";

export default function SessionActivity() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    startSessionActivityTracking();
    const onExpired = () => {
      if (pathname !== "/login" && pathname !== "/register") {
        router.replace("/login?reason=session-expired");
      }
    };
    window.addEventListener("livelearn:session-expired", onExpired);
    return () => window.removeEventListener("livelearn:session-expired", onExpired);
  }, [pathname, router]);
  return null;
}
