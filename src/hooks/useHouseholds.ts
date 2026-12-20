import { onAuthStateChanged, type User } from "firebase/auth";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";

import { auth, db } from "@/lib/firebase";
import type { Household } from "@/lib/householdService";

export interface JoinRequest {
  id: string;
  householdId: string;
  status: "pending" | "accepted" | "rejected";
}

export function useHouseholds() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [owned, setOwned] = useState<Household[]>([]);
  const [joined, setJoined] = useState<Household[]>([]);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [error, setError] = useState("");

  const uid = user?.uid;

  useEffect(
    () =>
      onAuthStateChanged(auth, (next) => {
        setOwned([]);
        setJoined([]);
        setRequests([]);
        setError("");
        setUser(next);
        setAuthReady(true);
      }),
    [],
  );

  useEffect(() => {
    if (!uid) return;

    let active = true;
    const listeners = new Map<string, () => void>();

    const stopOwned = onSnapshot(
      query(collection(db, "households"), where("ownerId", "==", uid)),
      (snap) => {
        if (active) {
          setOwned(
            snap.docs.map((d) => ({
              ...d.data(),
              id: d.id,
            })) as Household[],
          );
        }
      },
      (e) => {
        if (active) setError(e.message);
      },
    );

    const stopRequests = onSnapshot(
      query(collection(db, "joinRequests"), where("userId", "==", uid)),
      (snap) => {
        if (!active) return;

        const data = snap.docs.map((d) => ({
          ...d.data(),
          id: d.id,
        })) as JoinRequest[];

        setRequests(data);

        const accepted = new Set(
          data.filter((r) => r.status === "accepted").map((r) => r.householdId),
        );

        for (const [id, stop] of listeners) {
          if (!accepted.has(id)) {
            stop();
            listeners.delete(id);
          }
        }

        setJoined((prev) => prev.filter((h) => accepted.has(h.id)));

        for (const id of accepted) {
          if (listeners.has(id)) continue;

          const stop = onSnapshot(
            doc(db, "households", id),
            (d) => {
              if (!active || !listeners.has(id)) return;

              setJoined((prev) => {
                const rest = prev.filter((h) => h.id !== id);

                return d.exists()
                  ? [...rest, { ...d.data(), id: d.id } as Household]
                  : rest;
              });
            },
            (e) => {
              if (!active) return;

              setJoined((prev) => prev.filter((h) => h.id !== id));

              if (e.code !== "permission-denied") {
                setError(e.message);
              }
            },
          );

          listeners.set(id, stop);
        }
      },
      (e) => {
        if (active) setError(e.message);
      },
    );

    return () => {
      active = false;
      stopOwned();
      stopRequests();
      listeners.forEach((stop) => stop());
      listeners.clear();
    };
  }, [uid]);

  return {
    user,
    authReady,
    requests,
    error,
    households: [
      ...owned,
      ...joined.filter((h) => !owned.some((o) => o.id === h.id)),
    ],
  };
}
