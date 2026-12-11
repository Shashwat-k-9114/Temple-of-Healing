"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Hides chrome (e.g. the footer) on full-height, app-like surfaces. */
export function RouteGate({ hideOn, children }: { hideOn: string[]; children: ReactNode }) {
  const pathname = usePathname();
  if (hideOn.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return <>{children}</>;
}
