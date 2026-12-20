import { router, useFocusEffect } from "expo-router";
import { signOut, updateProfile } from "firebase/auth";
import { useCallback, useEffect, useState } from "react";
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

import AvatarPicker from "@/components/AvatarPicker";
import { useHouseholds } from "@/hooks/useHouseholds";
import { auth } from "@/lib/firebase";

import {
  createHousehold,
  leaveHousehold,
  renameHousehold,
  requestToJoinHousehold,
} from "@/lib/householdService";

export default function HouseholdScreen() {
  const { user, authReady, requests, households, error } = useHouseholds();

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [editingId, setEditingId] = useState("");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  const [profileName, setProfileName] = useState("");
  const [savedName, setSavedName] = useState("");
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    const currentName = user?.displayName || "";

    setProfileName(currentName);
    setSavedName(currentName);
    setName("");
    setCode("");
    setEditingId("");
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      const currentName = auth.currentUser?.displayName || "";

      setProfileName(currentName);
      setSavedName(currentName);
    }, []),
  );

  async function saveProfileName() {
    if (!auth.currentUser || !profileName.trim() || savingName) {
      return;
    }

    try {
      setSavingName(true);

      const nextName = profileName.trim();

      await updateProfile(auth.currentUser, {
        displayName: nextName,
      });

      setSavedName(nextName);
      setProfileName(nextName);

      Alert.alert("Klart", "Ditt namn har sparats.");
    } catch (e) {
      Alert.alert("Fel", String(e));
    } finally {
      setSavingName(false);
    }
  }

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

  function handleLeaveHousehold(householdId: string) {
    Alert.alert(
      "Lämna hushåll",
      "Är du säker på att du vill lämna hushållet?",
      [
        {
          text: "Avbryt",
          style: "cancel",
        },
        {
          text: "Lämna",
          style: "destructive",
          onPress: async () => {
            try {
              await leaveHousehold(householdId);

              Alert.alert("Klart", "Du har lämnat hushållet.");
            } catch (error) {
              Alert.alert("Fel", String(error));
            }
          },
        },
      ],
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 100 }}
    >
      <Text style={styles.title}>Hej, {savedName || "användare"}!</Text>

      {!!error && <Text style={{ color: "#C95B70" }}>{error}</Text>}

      <View style={styles.card}>
        <Text style={styles.heading}>Min profil</Text>

        <Text style={{ color: "#222222", marginBottom: 8 }}>Ditt namn</Text>

        <TextInput
          style={styles.input}
          value={profileName}
          placeholder="Ditt namn"
          placeholderTextColor="#888888"
          maxLength={60}
          onChangeText={setProfileName}
        />

        <TouchableOpacity
          style={styles.button}
          onPress={saveProfileName}
          disabled={!profileName.trim() || savingName}
        >
          <Text style={styles.buttonText}>
            {savingName ? "Sparar..." : "Spara namn"}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.heading, { marginTop: 16 }]}>Mina hushåll</Text>

      {households.length === 0 && <Text>Du tillhör inget hushåll ännu.</Text>}

      {households.map((household) => {
        const isOwner = household.ownerId === user.uid;

        return (
          <View key={household.id} style={styles.card}>
            <Text style={styles.heading}>{household.name}</Text>

            <Text>{isOwner ? "Ägare" : "Medlem"}</Text>

            <AvatarPicker
              key={user.uid + household.id}
              householdId={household.id}
              userId={user.uid}
            />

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

            {!isOwner && (
              <TouchableOpacity
                style={styles.leaveButton}
                onPress={() => handleLeaveHousehold(household.id)}
              >
                <Text style={styles.leaveButtonText}>Lämna hushåll</Text>
              </TouchableOpacity>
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
  leaveButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#C95B70",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 15,
  },
  leaveButtonText: {
    color: "#C95B70",
    fontSize: 15,
    fontWeight: "600",
  },
});
