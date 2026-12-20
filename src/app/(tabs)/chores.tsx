import { BottomTabInset } from "@/constants/theme";
import { router } from "expo-router";
import { collection, onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";

import { AvatarBadge } from "@/components/AvatarPicker";
import { useHouseholds } from "@/hooks/useHouseholds";
import { db } from "@/lib/firebase";

import {
  deleteChore as deleteRemoteChore,
  saveChore as saveRemoteChore,
  toggleChore as toggleRemoteChore,
  type Chore,
} from "@/lib/choreService";

import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

export default function ChoresScreen() {
  const {
    user,
    authReady,
    households,
    error: householdError,
  } = useHouseholds();

  const [selection, setSelection] = useState("");

  const household = households.find((h) => h.id === selection) ?? households[0];

  const householdId = household?.id;

  const [result, setResult] = useState<{
    key: string;
    chores: Chore[];
  }>({ key: "", chores: [] });

  const resultKey = (user?.uid ?? "") + ":" + (householdId ?? "");

  const chores = result.key === resultKey ? result.chores : [];

  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState("");
  const [busy, setBusy] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editMode, setEditMode] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [value, setValue] = useState(2);

  const [period, setPeriod] = useState(0);

  const periods = [
    "idag",
    "förra veckan",
    "förra månaden",
    "föregående månad",
    "förra året",
  ];

  useEffect(() => {
    setModalVisible(false);
    setEditMode(false);
    setDataError("");
    setResult({ key: "", chores: [] });
    setLoading(true);

    if (!user || !householdId) {
      setLoading(false);
      return;
    }

    let active = true;

    const stop = onSnapshot(
      collection(db, "households", householdId, "chores"),
      (snapshot) => {
        if (!active) return;

        setResult({
          key: resultKey,
          chores: snapshot.docs
            .map(
              (d) =>
                ({
                  ...d.data(),
                  id: d.id,
                }) as Chore,
            )
            .sort((a, b) => a.title.localeCompare(b.title, "sv")),
        });

        setDataError("");
        setLoading(false);
      },
      (e) => {
        if (!active) return;

        setDataError(e.message);
        setResult({ key: "", chores: [] });
        setLoading(false);
      },
    );

    return () => {
      active = false;
      stop();
    };
  }, [user?.uid, householdId, resultKey]);

  function openCreateModal() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setValue(2);
    setModalVisible(true);
  }

  function openEditModal(chore: Chore) {
    setEditingId(chore.id);
    setTitle(chore.title);
    setDescription(chore.description);
    setValue(chore.value);
    setModalVisible(true);
  }

  async function saveChore() {
    if (!title.trim() || !householdId || busy) return;

    try {
      setBusy(true);

      await saveRemoteChore(
        householdId,
        { title, description, value },
        editingId,
      );

      setModalVisible(false);
    } catch (e) {
      Alert.alert("Fel", String(e));
    } finally {
      setBusy(false);
    }
  }

  async function toggleChore(chore: Chore) {
    if (!householdId || busy) return;

    try {
      setBusy(true);

      await toggleRemoteChore(householdId, chore.id, !chore.completed);
    } catch (e) {
      Alert.alert("Fel", String(e));
    } finally {
      setBusy(false);
    }
  }

  function deleteChore(id: string) {
    if (!householdId || busy) return;

    const targetHousehold = householdId;

    Alert.alert("Ta bort syssla", "Vill du radera sysslan?", [
      {
        text: "Avbryt",
        style: "cancel",
      },
      {
        text: "Ta bort",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteRemoteChore(targetHousehold, id);
          } catch (e) {
            Alert.alert("Fel", String(e));
          }
        },
      },
    ]);
  }

  if (!authReady || !user || !householdId) {
    return (
      <SafeAreaView style={styles.screen}>
        <Text style={styles.headerTitle}>Hushållet</Text>

        <Text style={styles.emptyText}>
          {!authReady
            ? "Laddar..."
            : !user
              ? "Logga in för att se sysslor."
              : householdError ||
                "Skapa eller gå med i ett hushåll under Profil."}
        </Text>

        {authReady && (
          <TouchableOpacity
            style={[styles.actionButton, { margin: 20 }]}
            onPress={() => router.navigate("/household")}
          >
            <Text style={styles.actionText}>Till Profil</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Hushållet</Text>

        <Text style={styles.householdName}>{household?.name}</Text>

        {households.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.householdList}
          >
            {households.map((h) => (
              <TouchableOpacity
                key={h.id}
                disabled={busy}
                style={[
                  styles.householdOption,
                  h.id === householdId && styles.householdSelected,
                ]}
                onPress={() => setSelection(h.id)}
              >
                <Text style={styles.actionText}>{h.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <View style={styles.periodSelector}>
          <TouchableOpacity
            disabled={period === periods.length - 1}
            onPress={() =>
              setPeriod((previous) =>
                Math.min(previous + 1, periods.length - 1),
              )
            }
          >
            <Text style={styles.arrow}>‹</Text>
          </TouchableOpacity>

          <Text style={styles.periodText}>{periods[period]}</Text>

          <TouchableOpacity
            disabled={period === 0}
            onPress={() => setPeriod((previous) => Math.max(previous - 1, 0))}
          >
            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.list}>
        {period === 0 ? (
          <>
            {!!dataError && <Text style={styles.emptyText}>{dataError}</Text>}

            {loading && <Text style={styles.emptyText}>Laddar sysslor...</Text>}

            {!loading && !dataError && chores.length === 0 && (
              <Text style={styles.emptyText}>Inga sysslor ännu.</Text>
            )}

            {chores.map((chore) => (
              <View key={chore.id} style={styles.choreCard}>
                <TouchableOpacity
                  style={styles.choreContent}
                  onPress={() =>
                    editMode ? openEditModal(chore) : toggleChore(chore)
                  }
                >
                  <Text style={styles.choreTitle}>{chore.title}</Text>

                  {!editMode && (
                    <View style={styles.performer}>
                      <AvatarBadge
                        avatarId={
                          chore.completed ? chore.completedAvatarId : null
                        }
                      />

                      {chore.completed && (
                        <Text style={styles.performerName} numberOfLines={1}>
                          {chore.completedByName || "Medlem"}
                        </Text>
                      )}
                    </View>
                  )}

                  {editMode && <Text style={styles.editIcon}>✎</Text>}
                </TouchableOpacity>

                {editMode && (
                  <TouchableOpacity onPress={() => deleteChore(chore.id)}>
                    <Text style={styles.deleteText}>Ta bort</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </>
        ) : (
          <View style={styles.statisticsContainer}>
            <Text style={styles.statisticsTitle}>Statistik</Text>

            <Text style={styles.emptyText}>
              Historisk statistik kommer senare.
            </Text>
          </View>
        )}
      </ScrollView>

      {period === 0 && (
        <View style={styles.bottomButtons}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={openCreateModal}
          >
            <Text style={styles.actionIcon}>⊕</Text>
            <Text style={styles.actionText}>Lägg till</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => setEditMode(!editMode)}
          >
            <Text style={styles.actionIcon}>{editMode ? "✓" : "✎"}</Text>

            <Text style={styles.actionText}>{editMode ? "Klar" : "Ändra"}</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <SafeAreaView style={styles.modalScreen}>
          <ScrollView
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.modalTitle}>
              {editingId ? "Ändra syssla" : "Skapa en ny syssla"}
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Titel"
              placeholderTextColor="#AAAAAA"
              value={title}
              onChangeText={setTitle}
            />

            <TextInput
              style={styles.descriptionInput}
              placeholder="Beskrivning"
              placeholderTextColor="#AAAAAA"
              value={description}
              onChangeText={setDescription}
              multiline
              textAlignVertical="top"
            />

            <View style={styles.settingCard}>
              <View style={styles.settingDescription}>
                <Text style={styles.settingTitle}>Värde:</Text>

                <Text style={styles.helpText}>
                  Hur energikrävande är sysslan?
                </Text>
              </View>

              <View style={styles.numberSelector}>
                <TouchableOpacity
                  onPress={() => setValue(Math.max(1, value - 1))}
                >
                  <Text style={styles.numberButton}>−</Text>
                </TouchableOpacity>

                <View style={styles.numberCircle}>
                  <Text style={styles.numberText}>{value}</Text>
                </View>

                <TouchableOpacity
                  onPress={() => setValue(Math.min(10, value + 1))}
                >
                  <Text style={styles.numberButton}>+</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.actionText}>Avbryt</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, !title.trim() && styles.disabled]}
                disabled={!title.trim() || busy}
                onPress={saveChore}
              >
                <Text style={styles.actionText}>
                  {busy ? "Sparar..." : "Spara"}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F2F2F2",
  },
  householdName: {
    textAlign: "center",
    color: "#666666",
    paddingTop: 4,
  },
  householdList: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  householdOption: {
    padding: 8,
    borderRadius: 16,
    backgroundColor: "#EEEEEE",
  },
  householdSelected: {
    backgroundColor: "#F5C4D5",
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
    textAlign: "center",
    color: "#222222",
  },
  periodSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  arrow: {
    fontSize: 32,
    color: "#222222",
    paddingHorizontal: 8,
  },
  periodText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#222222",
  },
  content: {
    flex: 1,
  },
  list: {
    padding: 12,
    paddingBottom: 20,
  },
  choreCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 15,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: {
      width: 0,
      height: 3,
    },
    elevation: 3,
  },
  choreContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  choreTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    color: "#222222",
  },
  performer: {
    alignItems: "center",
    maxWidth: 100,
  },
  performerName: {
    fontSize: 11,
    color: "#666666",
    maxWidth: 100,
  },
  avatar: {
    fontSize: 20,
    color: "#888888",
  },
  editIcon: {
    fontSize: 23,
    color: "#222222",
  },
  deleteText: {
    color: "#C95B70",
    marginLeft: 15,
    fontSize: 13,
  },
  emptyText: {
    textAlign: "center",
    color: "#888888",
    marginTop: 25,
  },
  bottomButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 15,
    paddingBottom: BottomTabInset + 60,
  },
  actionButton: {
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 30,
    paddingVertical: 12,
    paddingHorizontal: 20,
    elevation: 2,
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: {
      width: 0,
      height: 2,
    },
  },
  actionIcon: {
    fontSize: 24,
    color: "#222222",
  },
  actionText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#222222",
  },
  statisticsContainer: {
    alignItems: "center",
    padding: 25,
  },
  statisticsTitle: {
    fontSize: 22,
    fontWeight: "600",
    color: "#222222",
  },
  modalScreen: {
    flex: 1,
    backgroundColor: "#F2F2F2",
  },
  modalContent: {
    padding: 15,
  },
  modalTitle: {
    fontSize: 23,
    fontWeight: "600",
    color: "#222222",
    marginBottom: 25,
  },
  input: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 10,
    fontSize: 16,
    color: "#222222",
    marginBottom: 15,
  },
  descriptionInput: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 10,
    fontSize: 16,
    color: "#222222",
    height: 130,
    marginBottom: 15,
  },
  settingCard: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },
  settingTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#222222",
  },
  settingDescription: {
    flexShrink: 1,
  },
  settingText: {
    color: "#222222",
    fontSize: 14,
  },
  numberSelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  numberCircle: {
    backgroundColor: "#C95B70",
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  numberButton: {
    fontSize: 23,
    color: "#222222",
    paddingHorizontal: 5,
  },
  helpText: {
    fontSize: 11,
    color: "#888888",
    marginTop: 4,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 25,
  },
  disabled: {
    opacity: 0.5,
  },
});
