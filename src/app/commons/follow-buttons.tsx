"use client";

import { useState, useTransition } from "react";
import { toggleMembership, toggleTopicFollow } from "@/lib/actions/commons";

export function JoinButton({ communityId, initial }: { communityId: string; initial: boolean }) {
  const [member, setMember] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn btn-outline btn-sm" aria-pressed={member} disabled={pending} onClick={() => start(async () => setMember((await toggleMembership(communityId)).member))}>
      {member ? "Joined" : "Join"}
    </button>
  );
}

export function TopicFollow({ topic, initial }: { topic: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button type="button" className="chip !min-h-8 !px-3 text-xs" aria-pressed={on} disabled={pending} onClick={() => start(async () => { setOn(!on); await toggleTopicFollow(topic); })}>
      #{topic}
    </button>
  );
}
