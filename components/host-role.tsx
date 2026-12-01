"use client";

import { useState } from "react";
import { actions, canRemoveHost, canStepDown, useStore } from "@/lib/store";
import type { Club, User } from "@/lib/types";
import { Button, Card } from "./ui";

// Shown to hosts on a clubmate's profile. Hosts can share the job: make a
// member a host, take it back, or step down themselves. A club always keeps
// at least one host, so the last one can't step down.
export function HostRole({ club, user }: { club: Club; user: User }) {
  const { db, mutate } = useStore();
  const [confirming, setConfirming] = useState(false);
  const membership = club.members.find((m) => m.userId === user.id);
  if (!membership) return null;

  const isMe = user.id === db.meId;
  const isHost = membership.role === "host";
  const hosts = club.members.filter((m) => m.role === "host").length;
  const set = (role: "host" | "member") => {
    setConfirming(false);
    mutate((d) => actions.setRole(d, club.id, user.id, role));
  };

  if (!isHost) {
    if (!confirming) {
      return (
        <Card className="flex items-center gap-3">
          <div className="flex-1">
            <p className="font-medium">Make {user.name} a host</p>
            <p className="text-sm text-muted">Hosts run the club with you.</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setConfirming(true)}>
            Make host
          </Button>
        </Card>
      );
    }
    return (
      <Card className="space-y-3">
        <h2 className="font-serif text-lg font-semibold">Make {user.name} a host?</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
          <li>They can change the club&apos;s details, current book and settings.</li>
          <li>They can open and close polls, approve join requests and reset the invite link.</li>
          <li>They can make other members hosts, or take it back{club.createdBy === db.meId ? " (but never from you, since you started the club)" : ""}.</li>
          <li>They can delete the club.</li>
        </ul>
        <div className="flex gap-2 pt-1">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={() => set("host")}>
            Make host
          </Button>
        </div>
      </Card>
    );
  }

  if (!canRemoveHost(club, user.id, db.meId)) {
    return <Card className="text-sm text-muted">{user.name} started {club.name}, so they stay a host unless they step down themselves.</Card>;
  }

  if (!canStepDown(club, user.id)) {
    return (
      <Card className="text-sm text-muted">
        {isMe
          ? "You're the only host. To step down, make someone else a host first."
          : `${user.name} is the only host.`}
      </Card>
    );
  }

  const title = isMe ? "Step down as host" : `Remove ${user.name} as host`;
  if (!confirming) {
    return (
      <Card className="flex items-center gap-3">
        <div className="flex-1">
          <p className="font-medium">{title}</p>
          <p className="text-sm text-muted">
            {isMe ? "You'll stay in the club as a member." : `They'll stay in the club as a member.`} {hosts - 1} {hosts - 1 === 1 ? "host" : "hosts"} will be left.
          </p>
        </div>
        <Button size="sm" variant="secondary" className="text-danger" onClick={() => setConfirming(true)}>
          {isMe ? "Step down" : "Remove"}
        </Button>
      </Card>
    );
  }
  return (
    <Card className="space-y-3">
      <h2 className="font-serif text-lg font-semibold">{title}?</h2>
      <p className="text-sm text-muted">
        {isMe
          ? "You won't be able to change the club's settings anymore. Another host can make you a host again."
          : `${user.name} will stay in ${club.name} as a member. You can make them a host again any time.`}
      </p>
      <div className="flex gap-2 pt-1">
        <Button variant="secondary" className="flex-1" onClick={() => setConfirming(false)}>
          Cancel
        </Button>
        <Button variant="danger" className="flex-1" onClick={() => set("member")}>
          {isMe ? "Step down" : "Remove as host"}
        </Button>
      </div>
    </Card>
  );
}
