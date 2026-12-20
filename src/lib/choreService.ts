import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    runTransaction,
    serverTimestamp,
    updateDoc,
    type Timestamp,
} from "firebase/firestore";

import { findAvatar, type AvatarId } from "./avatars";
import { auth, db } from "./firebase";

export interface Chore {
  id: string;
  title: string;
  description: string;
  value: number;
  completed: boolean;
  completedBy: string | null;
  completedByName: string | null;
  completedAvatarId: AvatarId | null;
  completedAt: Timestamp | null;
}

type ChoreInput = Pick<Chore, "title" | "description" | "value">;

function requireUser() {
  const uid = auth.currentUser?.uid;

  if (!uid) throw new Error("Du måste vara inloggad.");

  return uid;
}

export async function saveChore(
  householdId: string,
  input: ChoreInput,
  id?: string | null,
) {
  requireUser();

  const title = input.title.trim();

  if (!title || title.length > 100) {
    throw new Error("Ange en titel på 1–100 tecken.");
  }

  const data = {
    title,
    description: input.description.trim(),
    value: input.value,
  };

  const path = collection(db, "households", householdId, "chores");

  if (id) {
    await updateDoc(doc(path, id), data);
  } else {
    await addDoc(path, {
      ...data,
      completed: false,
      completedBy: null,
      completedByName: null,
      completedAvatarId: null,
      completedAt: null,
      createdAt: serverTimestamp(),
    });
  }
}

export async function toggleChore(
  householdId: string,
  choreId: string,
  complete: boolean,
) {
  const uid = requireUser();

  const performerName = (
    auth.currentUser?.displayName?.trim() || "Användare"
  ).slice(0, 60);

  const household = doc(db, "households", householdId);
  const choreRef = doc(household, "chores", choreId);
  const profileRef = doc(household, "avatarProfiles", uid);

  await runTransaction(db, async (tx) => {
    const chore = await tx.get(choreRef);

    if (!chore.exists()) {
      throw new Error("Sysslan finns inte längre.");
    }

    const data = chore.data();

    if (complete) {
      if (data.completed) {
        throw new Error("Sysslan är redan slutförd.");
      }

      const profile = await tx.get(profileRef);
      const avatar = findAvatar(profile.data()?.avatarId);

      if (!avatar) {
        throw new Error("Välj först en avatar för detta hushåll under Profil.");
      }

      tx.update(choreRef, {
        completed: true,
        completedBy: uid,
        completedByName: performerName,
        completedAvatarId: avatar.id,
        completedAt: serverTimestamp(),
      });
    } else {
      if (!data.completed) return;

      if (data.completedBy !== uid) {
        throw new Error("Bara den som utfört sysslan kan ångra den.");
      }

      tx.update(choreRef, {
        completed: false,
        completedBy: null,
        completedByName: null,
        completedAvatarId: null,
        completedAt: null,
      });
    }
  });
}

export async function deleteChore(householdId: string, id: string) {
  requireUser();

  await deleteDoc(doc(db, "households", householdId, "chores", id));
}
