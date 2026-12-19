import { router } from "expo-router";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { auth, db } from "../../lib/firebase";
import {
  createHousehold,
  renameHousehold,
  requestToJoinHousehold,
  type Household,
} from "../../lib/householdService";

interface JoinRequest {
  id: string;
  householdId: string;
  status: "pending" | "accepted" | "rejected";
}

export default function HouseholdScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [owned, setOwned] = useState<Household[]>([]);
  const [joined, setJoined] = useState<Household[]>([]);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [editingId, setEditingId] = useState("");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    setOwned([]);
    setJoined([]);
    setRequests([]);

    if (!user) return;

    let memberListeners: (() => void)[] = [];

    const ownedQuery = query(
      collection(db, "households"),
      where("ownerId", "==", user.uid),
    );

    const unsubscribeOwned = onSnapshot(
      ownedQuery,
      (snapshot) => {
        setOwned(
          snapshot.docs.map((item) => ({
            ...item.data(),
            id: item.id,
          })) as Household[],
        );
      },
      (error) => Alert.alert("Databasfel", error.message),
    );

    const requestsQuery = query(
      collection(db, "joinRequests"),
      where("userId", "==", user.uid),
    );

    const unsubscribeRequests = onSnapshot(
      requestsQuery,
      (snapshot) => {
        const data = snapshot.docs.map((item) => ({
          ...item.data(),
          id: item.id,
        })) as JoinRequest[];

        setRequests(data);

        memberListeners.forEach((stop) => stop());
        memberListeners = [];
        setJoined([]);

        const acceptedIds = [
          ...new Set(
            data
              .filter((item) => item.status === "accepted")
              .map((item) => item.householdId),
          ),
        ];

        acceptedIds.forEach((id) => {
          const stop = onSnapshot(
            doc(db, "households", id),
            (household) => {
              if (!household.exists()) return;

              const value = {
                ...household.data(),
                id: household.id,
              } as Household;

              setJoined((previous) => [
                ...previous.filter((item) => item.id !== id),
                value,
              ]);
            },
            (error) => Alert.alert("Databasfel", error.message),
          );

          memberListeners.push(stop);
        });
      },
      (error) => Alert.alert("Databasfel", error.message),
    );

    return () => {
      unsubscribeOwned();
      unsubscribeRequests();
      memberListeners.forEach((stop) => stop());
    };
  }, [user]);

  async function handleCreate() {
    try {
      setBusy(true);
      await createHousehold(name);
      setName("");
      Alert.alert("Klart", "Hushållet har skapats.");
    } catch (error) {
      Alert.alert("Fel", String(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin() {
    try {
      setBusy(true);
      await requestToJoinHousehold(code);
      setCode("");

      Alert.alert(
        "Förfrågan skickad",
        "Invänta hushållets ägares godkännande.",
      );
    } catch (error) {
      Alert.alert("Fel", String(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleRename(id: string) {
    try {
      await renameHousehold(id, newName);
      setEditingId("");
      setNewName("");
    } catch (error) {
      Alert.alert("Fel", String(error));
    }
  }

  async function logout() {
    try {
      await signOut(auth);
      router.replace("/login");
    } catch (error) {
      Alert.alert("Fel", String(error));
    }
  }

  if (!authReady) {
    return (
      <View style={styles.container}>
        <Text>Laddar...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Välkommen till Hushållet</Text>

        <TouchableOpacity
          style={styles.button}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.buttonText}>Logga in</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.button}
          onPress={() => router.push("/register")}
        >
          <Text style={styles.buttonText}>Registrera konto</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const households = [
    ...owned,
    ...joined.filter((item) => !owned.some((owner) => owner.id === item.id)),
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 100 }}
    >
      <Text style={styles.title}>Hej, {user.displayName || "användare"}!</Text>

      <Text style={styles.heading}>Mina hushåll</Text>

      {households.length === 0 && <Text>Du tillhör inget hushåll ännu.</Text>}

      {households.map((household) => {
        const isOwner = household.ownerId === user.uid;

        return (
          <View key={household.id} style={styles.card}>
            <Text style={styles.heading}>{household.name}</Text>

            <Text>{isOwner ? "Ägare" : "Medlem"}</Text>

            {isOwner && (
              <>
                <Text style={styles.code}>{household.code}</Text>

                <TouchableOpacity
                  style={styles.button}
                  onPress={() =>
                    Share.share({
                      message: `Gå med i mitt hushåll! Kod: ${household.code}`,
                    })
                  }
                >
                  <Text style={styles.buttonText}>Dela hushållskod</Text>
                </TouchableOpacity>

                {editingId === household.id ? (
                  <>
                    <TextInput
                      style={styles.input}
                      value={newName}
                      onChangeText={setNewName}
                    />

                    <TouchableOpacity
                      style={styles.button}
                      onPress={() => handleRename(household.id)}
                    >
                      <Text style={styles.buttonText}>Spara namn</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    style={styles.button}
                    onPress={() => {
                      setEditingId(household.id);
                      setNewName(household.name);
                    }}
                  >
                    <Text style={styles.buttonText}>Ändra namn</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.button}
                  onPress={() =>
                    router.push({
                      pathname: "/join-requests",
                      params: {
                        householdId: household.id,
                      },
                    })
                  }
                >
                  <Text style={styles.buttonText}>Medlemsförfrågningar</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        );
      })}

      <View style={styles.card}>
        <Text style={styles.heading}>Skapa hushåll</Text>

        <TextInput
          style={styles.input}
          placeholder="Hushållets namn"
          value={name}
          onChangeText={setName}
        />

        <TouchableOpacity
          style={styles.button}
          onPress={handleCreate}
          disabled={busy}
        >
          <Text style={styles.buttonText}>Skapa hushåll</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Gå med i hushåll</Text>

        <TextInput
          style={styles.input}
          placeholder="Ange hushållskod"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          maxLength={6}
        />

        <TouchableOpacity
          style={styles.button}
          onPress={handleJoin}
          disabled={busy}
        >
          <Text style={styles.buttonText}>Skicka förfrågan</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Mina förfrågningar</Text>

        {requests.length === 0 && <Text>Inga skickade förfrågningar.</Text>}

        {requests.map((request) => (
          <Text key={request.id} style={{ marginBottom: 10 }}>
            {request.status === "pending"
              ? "Inväntar godkännande"
              : request.status === "accepted"
                ? "Godkänd"
                : "Nekad"}
          </Text>
        ))}
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={logout}>
        <Text style={styles.buttonText}>Logga ut</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    paddingTop: 65,
    backgroundColor: "#F4F7F5",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#254D3C",
    marginBottom: 25,
  },
  heading: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#254D3C",
    marginBottom: 15,
  },
  card: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 15,
    marginTop: 15,
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: "#DDDDDD",
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    color: "#222222",
  },
  button: {
    backgroundColor: "#327653",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 10,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
  },
  code: {
    fontSize: 32,
    fontWeight: "bold",
    letterSpacing: 5,
    textAlign: "center",
    color: "#254D3C",
    marginVertical: 20,
  },
  logoutButton: {
    backgroundColor: "#C94C4C",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 20,
  },
});
