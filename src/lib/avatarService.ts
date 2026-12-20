import { doc, runTransaction } from "firebase/firestore";
import { findAvatar, type AvatarId } from "./avatars";
import { auth, db } from "./firebase";

export async function chooseAvatar(householdId: string, avatarId: AvatarId) {
  const uid = auth.currentUser?.uid;

  if (!uid) throw new Error("Du måste vara inloggad.");
  if (!findAvatar(avatarId)) throw new Error("Ogiltig avatar.");

  const profileRef = doc(db, "households", householdId, "avatarProfiles", uid);

  const claimRef = doc(db, "households", householdId, "avatarClaims", avatarId);

  await runTransaction(db, async (tx) => {
    const profile = await tx.get(profileRef);
    const claim = await tx.get(claimRef);

    const previous = profile.data()?.avatarId as AvatarId | undefined;

    if (claim.exists() && claim.data().userId !== uid) {
      throw new Error("Avataren är redan upptagen. Välj en annan.");
    }

    if (previous === avatarId && claim.exists()) return;

    // Frigör tidigare avatar
    if (previous && previous !== avatarId) {
      tx.delete(doc(db, "households", householdId, "avatarClaims", previous));
    }

    // Reservera den nya avataren
    tx.set(claimRef, { userId: uid });
    tx.set(profileRef, { avatarId });
  });
}
