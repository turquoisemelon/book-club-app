"use client";

import { useContext } from "react";
import { StoreContext } from "@/stores/store";

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}

export function useClub(id: string) {
  const { db } = useStore();
  const club = db.clubs.find((c) => c.id === id);
  const book = club?.currentBookId ? db.books.find((b) => b.id === club.currentBookId) : undefined;
  const me = club?.members.find((m) => m.userId === db.meId);
  const isHost = me?.role === "host";
  return { club, book, me, isHost, db };
}
