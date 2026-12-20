import { router } from "expo-router";
import { collection, onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";

import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { BottomTabInset } from "@/constants/theme";
import { useHouseholds } from "@/hooks/useHouseholds";
import { db } from "@/lib/firebase";

import type { Completion } from "@/lib/choreHistory";
import type { Chore } from "@/lib/choreService";

import ChoreStatistics, {
    getStatisticsPeriods,
} from "@/components/ChoreStatistics";

export default function StatisticsScreen() {
  const {
    user,
    authReady,
    households,
    error: householdError,
  } = useHouseholds();

  const [selection, setSelection] = useState("");

  const household = households.find((h) => h.id === selection) ?? households[0];

  const householdId = household?.id;

  const key = (user?.uid ?? "") + ":" + (householdId ?? "");

  const [choreResult, setChoreResult] = useState<{
    key: string;
    data: Chore[];
  }>({
    key: "",
    data: [],
  });

  const [historyResult, setHistoryResult] = useState<{
    key: string;
    data: Completion[];
  }>({
    key: "",
    data: [],
  });

  const [error, setError] = useState("");

  const [period, setPeriod] = useState(1);

  const [now, setNow] = useState(() => new Date());

  const periods = getStatisticsPeriods(now);

  const selectedPeriod = periods[period - 1] ?? periods[0];

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setChoreResult({
      key: "",
      data: [],
    });

    setHistoryResult({
      key: "",
      data: [],
    });

    setError("");

    if (!user || !householdId) return;

    let active = true;

    const stopChores = onSnapshot(
      collection(db, "households", householdId, "chores"),
      (snapshot) => {
        if (!active) return;

        setChoreResult({
          key,
          data: snapshot.docs.map(
            (item) =>
              ({
                ...item.data(),
                id: item.id,
              }) as Chore,
          ),
        });
      },
      (err) => {
        if (active) setError(err.message);
      },
    );

    const stopHistory = onSnapshot(
      collection(db, "households", householdId, "choreCompletions"),
      (snapshot) => {
        if (!active) return;

        setHistoryResult({
          key,
          data: snapshot.docs.map(
            (item) =>
              ({
                ...item.data({
                  serverTimestamps: "estimate",
                }),
                id: item.id,
              }) as Completion,
          ),
        });
      },
      (err) => {
        if (active) setError(err.message);
      },
    );

    return () => {
      active = false;
      stopChores();
      stopHistory();
    };
  }, [user?.uid, householdId, key]);

  const loading = choreResult.key !== key || historyResult.key !== key;

  if (!authReady || !user || !householdId) {
    return (
      <SafeAreaView style={styles.screen}>
        <Text style={styles.headerTitle}>Hushållet</Text>

        <Text style={styles.emptyText}>
          {!authReady
            ? "Laddar..."
            : !user
              ? "Logga in för att se statistik."
              : householdError || "Skapa eller gå med i ett hushåll."}
        </Text>

        {authReady && (
          <TouchableOpacity
            style={styles.profileButton}
            onPress={() => router.navigate("/household")}
          >
            <Text style={styles.profileButtonText}>Till Profil</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Hushållet</Text>

        {households.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.householdList}
          >
            {households.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.householdButton,
                  item.id === householdId && styles.selectedHousehold,
                ]}
                onPress={() => setSelection(item.id)}
              >
                <Text>{item.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <View style={styles.periodSelector}>
          <TouchableOpacity
            disabled={period === periods.length}
            onPress={() =>
              setPeriod((previous) => Math.min(previous + 1, periods.length))
            }
          >
            <Text style={styles.arrow}>‹</Text>
          </TouchableOpacity>

          <Text style={styles.periodText}>{selectedPeriod.label}</Text>

          <TouchableOpacity
            disabled={period === 1}
            onPress={() => setPeriod((previous) => Math.max(previous - 1, 1))}
          >
            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {error ? (
          <Text style={styles.emptyText}>{error}</Text>
        ) : loading ? (
          <Text style={styles.emptyText}>Laddar statistik...</Text>
        ) : (
          <ChoreStatistics
            chores={choreResult.data}
            history={historyResult.data}
            period={period}
            now={now}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FAFAFA",
  },
  header: {
    backgroundColor: "#FFFFFF",
    paddingTop: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#DDDDDD",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "600",
    color: "#333333",
    textAlign: "center",
  },
  periodSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    paddingVertical: 6,
  },
  periodText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333333",
  },
  arrow: {
    fontSize: 32,
    color: "#333333",
    paddingHorizontal: 8,
  },
  content: {
    paddingHorizontal: 12,
    paddingBottom: BottomTabInset + 35,
  },
  emptyText: {
    textAlign: "center",
    fontSize: 14,
    color: "#888888",
    margin: 20,
  },
  householdList: {
    padding: 10,
    gap: 8,
  },
  householdButton: {
    backgroundColor: "#EEEEEE",
    padding: 10,
    borderRadius: 15,
  },
  selectedHousehold: {
    backgroundColor: "#F5C4D5",
  },
  profileButton: {
    backgroundColor: "#327653",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    marginHorizontal: 20,
  },
  profileButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
});
