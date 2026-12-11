"use client";

import { useState, useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import { toggleFollowExpert } from "@/lib/actions/experts";

export function FollowButton({ expertId, initial, signedIn }: { expertId: string; initial: boolean; signedIn: boolean }) {
  const [following, setFollowing] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <button
      type="button"
      className="btn btn-outline"
      aria-pressed={following}
      disabled={pending}
      onClick={() => {
        if (!signedIn) return router.push(`/sign-in?callbackUrl=${encodeURIComponent(pathname)}`);
        start(async () => setFollowing((await toggleFollowExpert(expertId)).following));
      }}
    >
      {following ? "Following" : "Follow"}
    </button>
  );
}

export function ShareButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-quiet"
      onClick={async () => {
        const url = `${window.location.origin}${path}`;
        try {
          if (navigator.share) await navigator.share({ url });
          else {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }
        } catch {
          /* dismissed */
        }
      }}
    >
      {copied ? "Link copied" : "Share"}
    </button>
  );
}
