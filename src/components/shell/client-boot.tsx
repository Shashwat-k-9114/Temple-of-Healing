"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Records the visitor's time zone (so Today's atmosphere follows *their* day)
 * and registers the service worker for offline fallbacks. No tracking.
 */
export function ClientBoot() {
  const router = useRouter();
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const existing = document.cookie.match(/(?:^|; )toh_tz=([^;]*)/)?.[1];
      if (tz && decodeURIComponent(existing ?? "") !== tz) {
        document.cookie = `toh_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
        if (existing !== undefined) router.refresh();
      }
    } catch {
      /* ignore */
    }
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, [router]);
  return null;
}
