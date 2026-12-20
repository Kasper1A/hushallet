import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { AVATARS, findAvatar, type AvatarId } from "@/lib/avatars";
import { chooseAvatar } from "@/lib/avatarService";
import { db } from "@/lib/firebase";
import { collection, onSnapshot } from "firebase/firestore";

export default function AvatarPicker({
  householdId,
  userId,
}: {
  householdId: string;
  userId: string;
}) {
  const [claims, setClaims] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setReady(false);
    setClaims({});
    setError("");

    return onSnapshot(
      collection(db, "households", householdId, "avatarClaims"),
      (snapshot) => {
        const next: Record<string, string> = {};

        snapshot.forEach((item) => {
          next[item.id] = item.data().userId;
        });

        setClaims(next);
        setError("");
        setReady(true);
      },
      () => {
        setError("Kunde inte hämta avatarer.");
        setReady(false);
      },
    );
  }, [householdId, userId]);

  async function select(id: AvatarId) {
    if (busy) return;

    try {
      setBusy(true);
      await chooseAvatar(householdId, id);
    } catch (e) {
      Alert.alert("Kunde inte välja avatar", String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Välj avatar</Text>

      {!!error && <Text style={styles.hint}>{error}</Text>}

      {!ready && !error && <Text style={styles.hint}>Laddar avatarer...</Text>}

      <View style={styles.grid}>
        {AVATARS.map((avatar) => {
          const selected = claims[avatar.id] === userId;
          const taken = !!claims[avatar.id] && !selected;

          return (
            <TouchableOpacity
              key={avatar.id}
              accessibilityRole="button"
              accessibilityLabel={avatar.label + (taken ? ", upptagen" : "")}
              accessibilityState={{
                selected,
                disabled: taken || !ready || busy,
              }}
              disabled={taken || !ready || busy}
              onPress={() => select(avatar.id)}
              style={[styles.option, taken && styles.taken]}
            >
              <AvatarBadge avatarId={avatar.id} selected={selected} />

              <Text style={styles.hint}>
                {selected ? "Din" : taken ? "Upptagen" : "Ledig"}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export function AvatarBadge({
  avatarId,
  selected = false,
}: {
  avatarId: string | null | undefined;
  selected?: boolean;
}) {
  const avatar = findAvatar(avatarId);

  return (
    <View
      style={[
        styles.circle,
        { backgroundColor: avatar?.color ?? "#EEEEEE" },
        selected && styles.selected,
      ]}
    >
      <Text style={styles.emoji}>{avatar?.emoji ?? "?"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 16,
  },
  title: {
    color: "#222222",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  option: {
    width: "25%",
    alignItems: "center",
    paddingVertical: 8,
    gap: 4,
  },
  circle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  selected: {
    borderWidth: 3,
    borderColor: "#327653",
  },
  emoji: {
    fontSize: 24,
  },
  hint: {
    fontSize: 11,
    color: "#666666",
  },
  taken: {
    opacity: 0.45,
  },
});
