import {
    collection,
    doc,
    runTransaction,
    serverTimestamp,
    type Timestamp,
} from "firebase/firestore";

import { findAvatar, type AvatarId } from "./avatars";
import type { Chore } from "./choreService";
import { auth, db } from "./firebase";

export interface Completion {
  id: string;
  choreId: string;
  choreTitle?: string;
  choreValue?: number;
  userId: string;
  userName: string;
  avatarId: AvatarId | null;
  completedAt: Timestamp | null;
}

type HistoricalChore = Chore & {
  createdAt?: Timestamp;
};

export async function completeChore(householdId: string, choreId: string) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Du måste vara inloggad.");
  }

  const household = doc(db, "households", householdId);

  const eventRef = doc(collection(household, "choreCompletions"));

  await runTransaction(db, async (transaction) => {
    const chore = await transaction.get(doc(household, "chores", choreId));

    const profile = await transaction.get(
      doc(household, "avatarProfiles", user.uid),
    );

    if (!chore.exists()) {
      throw new Error("Sysslan finns inte längre.");
    }

    const avatar = findAvatar(profile.data()?.avatarId);

    if (!avatar) {
      throw new Error("Välj först en avatar under Profil.");
    }

    transaction.set(eventRef, {
      choreId,
      choreTitle: chore.data().title,
      choreValue: chore.data().value,
      userId: user.uid,
      userName: (user.displayName?.trim() || "Användare").slice(0, 60),
      avatarId: avatar.id,
      completedAt: serverTimestamp(),
    });
  });
}

function millis(value: Timestamp | null | undefined) {
  return value?.toMillis() ?? 0;
}

function calendarDay(date: Date) {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
}

export function getChoreStatus(
  chore: HistoricalChore,
  history: Completion[],
  now: Date,
) {
  const events = history.filter((event) => event.choreId === chore.id);

  // Bevarar information från tidigare utförda sysslor.
  if (chore.completed && chore.completedBy && chore.completedAt) {
    events.push({
      id: "legacy",
      choreId: chore.id,
      userId: chore.completedBy,
      userName: chore.completedByName || "Medlem",
      avatarId: chore.completedAvatarId,
      completedAt: chore.completedAt,
    });
  }

  events.sort((a, b) => millis(b.completedAt) - millis(a.completedAt));

  // Varje användare visas endast en gång.
  const performers = Array.from(
    new Map(
      events
        .slice()
        .reverse()
        .map((event) => [event.userId, event]),
    ).values(),
  ).sort((a, b) => millis(b.completedAt) - millis(a.completedAt));

  const last = events[0]?.completedAt ?? null;

  const reference = last ?? chore.createdAt;

  const days = reference
    ? Math.max(0, calendarDay(now) - calendarDay(reference.toDate()))
    : null;

  const lastText = !last
    ? "Aldrig gjord"
    : days === 0
      ? "Gjort idag"
      : days === 1
        ? "Gjort igår (1 dag sedan)"
        : `Gjort för ${days} dagar sedan`;

  return {
    performers,
    lastText,
    overdue: days !== null && days >= 7,
  };
}
