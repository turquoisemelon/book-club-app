"use client";

import type { User } from "@/lib/types";

export function Avatar({ user, size = 32 }: { user?: User; size?: number }) {
  if (user?.avatar) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.avatar}
        alt={user.name}
        title={user.name}
        width={size}
        height={size}
        className="inline-block shrink-0 rounded-full object-cover ring-2 ring-paper"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-paper"
      style={{ width: size, height: size, background: user?.color ?? "#999", fontSize: size * 0.42 }}
      title={user?.name}
    >
      {user?.name.charAt(0) ?? "?"}
    </span>
  );
}

export function AvatarStack({ users, max = 5 }: { users: (User | undefined)[]; max?: number }) {
  const shown = users.slice(0, max);
  return (
    <div className="flex items-center">
      {shown.map((u, i) => (
        <span key={u?.id ?? i} className={i ? "-ml-2" : ""}>
          <Avatar user={u} size={28} />
        </span>
      ))}
      {users.length > max && <span className="ml-1 text-xs text-muted">+{users.length - max}</span>}
    </div>
  );
}
