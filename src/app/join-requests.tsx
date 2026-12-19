import { useLocalSearchParams } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import {
    collection,
    doc,
    getDoc,
    onSnapshot,
    query,
    runTransaction,
    serverTimestamp,
    where,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import {
    Alert,
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { auth, db } from "../lib/firebase";

interface JoinRequest {
  id: string;
  householdId: string;
  userId: string;
  userName: string;
  status: "pending" | "accepted" | "rejected";
}

export default function JoinRequestsScreen() {
  const { householdId } = useLocalSearchParams<{
    householdId: string;
  }>();

  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let unsubscribeRequests: (() => void) | undefined;
    let active = true;
    let version = 0;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      const currentVersion = ++version;

      unsubscribeRequests?.();
      setIsOwner(false);
      setRequests([]);
      setError("");
      setLoading(true);

      if (!user || !householdId) {
        setLoading(false);
        return;
      }

      try {
        const household = await getDoc(doc(db, "households", householdId));

        if (!active || currentVersion !== version) return;

        if (!household.exists() || household.data().ownerId !== user.uid) {
          setLoading(false);
          return;
        }

        setIsOwner(true);

        const requestsQuery = query(
          collection(db, "joinRequests"),
          where("householdId", "==", householdId),
        );

        unsubscribeRequests = onSnapshot(
          requestsQuery,
          (snapshot) => {
            const data = snapshot.docs.map((item) => ({
              ...item.data(),
              id: item.id,
            })) as JoinRequest[];

            setRequests(data.filter((item) => item.status === "pending"));

            setLoading(false);
          },
          (err) => {
            setError(err.message);
            setLoading(false);
          },
        );
      } catch (err) {
        if (!active || currentVersion !== version) return;
        setError(String(err));
        setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribeAuth();
      unsubscribeRequests?.();
    };
  }, [householdId]);

  async function handleRequest(request: JoinRequest, accept: boolean) {
    try {
      await runTransaction(db, async (transaction) => {
        const householdRef = doc(db, "households", request.householdId);

        const requestRef = doc(db, "joinRequests", request.id);

        const household = await transaction.get(householdRef);
        const currentRequest = await transaction.get(requestRef);

        if (
          !auth.currentUser ||
          !household.exists() ||
          household.data().ownerId !== auth.currentUser.uid
        ) {
          throw new Error("Du är inte ägare av hushållet.");
        }

        if (
          !currentRequest.exists() ||
          currentRequest.data().status !== "pending" ||
          currentRequest.data().householdId !== request.householdId ||
          currentRequest.data().userId !== request.userId
        ) {
          throw new Error("Förfrågan är inte längre giltig.");
        }

        if (accept) {
          const memberRef = doc(
            db,
            "households",
            request.householdId,
            "members",
            request.userId,
          );

          transaction.set(memberRef, {
            userId: request.userId,
            userName: currentRequest.data().userName,
            requestId: request.id,
            role: "member",
            joinedAt: serverTimestamp(),
          });
        }

        transaction.update(requestRef, {
          status: accept ? "accepted" : "rejected",
          respondedAt: serverTimestamp(),
        });
      });

      Alert.alert(
        "Klart",
        accept
          ? "Användaren har lagts till i hushållet."
          : "Förfrågan har nekats.",
      );
    } catch (err) {
      Alert.alert("Fel", String(err));
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <Text>Laddar förfrågningar...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Text>{error}</Text>
      </View>
    );
  }

  if (!isOwner) {
    return (
      <View style={styles.container}>
        <Text>Endast hushållets ägare kan se medlemsförfrågningar.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Medlemsförfrågningar</Text>

      <Text style={styles.subtitle}>
        {requests.length} väntande förfrågningar
      </Text>

      <FlatList
        data={requests}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <Text style={styles.empty}>Inga väntande förfrågningar.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.userName}</Text>

            <Text style={styles.description}>Vill gå med i ditt hushåll.</Text>

            <View style={styles.buttons}>
              <TouchableOpacity
                style={styles.acceptButton}
                onPress={() => handleRequest(item, true)}
              >
                <Text style={styles.buttonText}>Acceptera</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.rejectButton}
                onPress={() => handleRequest(item, false)}
              >
                <Text style={styles.buttonText}>Neka</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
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
    fontSize: 26,
    fontWeight: "bold",
    color: "#254D3C",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: "#777",
    marginBottom: 25,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 20,
    marginBottom: 15,
  },
  name: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 5,
  },
  description: {
    fontSize: 15,
    color: "#777",
    marginBottom: 20,
  },
  buttons: {
    flexDirection: "row",
    gap: 10,
  },
  acceptButton: {
    flex: 1,
    backgroundColor: "#327653",
    padding: 13,
    borderRadius: 8,
    alignItems: "center",
  },
  rejectButton: {
    flex: 1,
    backgroundColor: "#C94C4C",
    padding: 13,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  empty: {
    textAlign: "center",
    color: "#777",
    marginTop: 40,
  },
});
