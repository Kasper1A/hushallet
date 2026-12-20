import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";

import { auth, db } from "./firebase";

export interface Household {
  id: string;
  name: string;
  code: string;
  ownerId: string;
}

export async function createHousehold(name: string) {
  const user = auth.currentUser;

  if (!user) throw new Error("Du måste vara inloggad.");
  if (!name.trim()) throw new Error("Ange ett namn på hushållet.");

  for (let attempt = 0; attempt < 10; attempt++) {
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    const householdRef = doc(collection(db, "households"));
    const codeRef = doc(db, "householdCodes", code);

    try {
      await runTransaction(db, async (tx) => {
        if ((await tx.get(codeRef)).exists()) {
          throw new Error("CODE_EXISTS");
        }

        tx.set(householdRef, {
          name: name.trim(),
          code,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
        });

        tx.set(codeRef, {
          householdId: householdRef.id,
        });
      });

      return householdRef.id;
    } catch (error) {
      if (error instanceof Error && error.message === "CODE_EXISTS") {
        continue;
      }

      throw error;
    }
  }

  throw new Error("Kunde inte generera en hushållskod.");
}

export async function requestToJoinHousehold(code: string) {
  const user = auth.currentUser;

  if (!user) throw new Error("Du måste vara inloggad.");

  if (!/^\d{6}$/.test(code.trim())) {
    throw new Error("Koden måste innehålla sex siffror.");
  }

  const codeSnapshot = await getDoc(doc(db, "householdCodes", code.trim()));

  if (!codeSnapshot.exists()) {
    throw new Error("Hushållskoden finns inte.");
  }

  const householdId = codeSnapshot.data().householdId;

  const requestRef = doc(db, "joinRequests", `${householdId}_${user.uid}`);

  await runTransaction(db, async (tx) => {
    const existing = await tx.get(requestRef);

    if (existing.exists()) {
      throw new Error("Du har redan skickat en förfrågan till detta hushåll.");
    }

    tx.set(requestRef, {
      householdId,
      userId: user.uid,
      userName: user.displayName || "Användare",
      status: "pending",
      inviteCode: code.trim(),
      createdAt: serverTimestamp(),
    });
  });
}

export async function renameHousehold(householdId: string, name: string) {
  if (!name.trim()) {
    throw new Error("Namnet får inte vara tomt.");
  }

  await updateDoc(doc(db, "households", householdId), {
    name: name.trim(),
  });
}

export async function leaveHousehold(householdId: string) {
  const uid = auth.currentUser?.uid;

  if (!uid) throw new Error("Du måste vara inloggad.");

  const householdRef = doc(db, "households", householdId);
  const memberRef = doc(householdRef, "members", uid);
  const profileRef = doc(householdRef, "avatarProfiles", uid);

  const requestRef = doc(db, "joinRequests", `${householdId}_${uid}`);

  await runTransaction(db, async (tx) => {
    const household = await tx.get(householdRef);
    const member = await tx.get(memberRef);
    const profile = await tx.get(profileRef);
    const request = await tx.get(requestRef);

    if (household.data()?.ownerId === uid) {
      throw new Error("Ägaren kan inte lämna sitt eget hushåll.");
    }

    if (!member.exists()) {
      throw new Error("Du är inte medlem.");
    }

    if (!request.exists() || request.data().status !== "accepted") {
      throw new Error("Medlemskapet saknar en godkänd förfrågan.");
    }

    // Frigör användarens avatar
    if (profile.exists()) {
      tx.delete(doc(householdRef, "avatarClaims", profile.data().avatarId));
      tx.delete(profileRef);
    }

    // Radera medlemskap och medlemsförfrågan
    tx.delete(memberRef);
    tx.delete(requestRef);
  });
}
