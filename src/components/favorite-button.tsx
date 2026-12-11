"use client";

import { useState, useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import { toggleFavorite } from "@/lib/actions/today";
import { IconHeart } from "@/components/ui/icons";

export function FavoriteButton({ kind, refId, initial, signedIn, compact = false }: { kind: string; refId: string; initial: boolean; signedIn: boolean; compact?: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <button
      type="button"
      aria-pressed={saved}
      disabled={pending}
      onClick={() => {
        if (!signedIn) return router.push(`/sign-in?callbackUrl=${encodeURIComponent(pathname)}`);
        start(async () => setSaved((await toggleFavorite(kind, refId)).saved));
      }}
      className={compact ? "btn btn-quiet h-10 w-10 !p-0" : "btn btn-outline"}
      aria-label={compact ? (saved ? "Remove bookmark" : "Bookmark") : undefined}
    >
      <IconHeart size={17} filled={saved} />
      {!compact && (saved ? "Bookmarked" : "Bookmark")}
    </button>
  );
}
