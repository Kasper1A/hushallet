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
  type Chore,
} from "@/lib/choreService";

import {
  completeChore,
  getChoreStatus,
  type Completion,
} from "@/lib/choreHistory";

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

  const resultKey = (user?.uid ?? "") + ":" + (householdId ?? "");

  const [result, setResult] = useState<{
    key: string;
    chores: Chore[];
  }>({
    key: "",
    chores: [],
  });

  const chores = result.key === resultKey ? result.chores : [];

  const [historyResult, setHistoryResult] = useState<{
    key: string;
    events: Completion[];
  }>({
    key: "",
    events: [],
  });

  const historyReady = historyResult.key === resultKey;

  const history = historyReady ? historyResult.events : [];

  const [historyError, setHistoryError] = useState("");
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState("");
  const [busy, setBusy] = useState(false);

  const [detailId, setDetailId] = useState<string | null>(null);

  const detail = chores.find((chore) => chore.id === detailId);

  const [modalVisible, setModalVisible] = useState(false);
  const [editMode, setEditMode] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [value, setValue] = useState(2);

  const [now, setNow] = useState(() => new Date());

  // Uppdaterar datum automatiskt.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);

    return () => clearInterval(timer);
  }, []);

  // Hämtar hushållets sysslor.
  useEffect(() => {
    setModalVisible(false);
    setEditMode(false);
    setDetailId(null);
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
              (item) =>
                ({
                  ...item.data(),
                  id: item.id,
                }) as Chore,
            )
            .sort((a, b) => a.title.localeCompare(b.title, "sv")),
        });

        setDataError("");
        setLoading(false);
      },
      (error) => {
        if (!active) return;

        setDataError(error.message);
        setResult({ key: "", chores: [] });
        setLoading(false);
      },
    );

    return () => {
      active = false;
      stop();
    };
  }, [user?.uid, householdId, resultKey]);

  // Hämtar historik över utförda sysslor.
  useEffect(() => {
    setHistoryResult({ key: "", events: [] });
    setHistoryError("");

    if (!householdId || !user) return;

    let active = true;

    const stop = onSnapshot(
      collection(db, "households", householdId, "choreCompletions"),
      (snapshot) => {
        if (!active) return;

        setHistoryResult({
          key: resultKey,
          events: snapshot.docs.map(
            (item) =>
              ({
                ...item.data({
                  serverTimestamps: "estimate",
                }),
                id: item.id,
              }) as Completion,
          ),
        });

        setHistoryError("");
      },
      (error) => {
        if (!active) return;

        setHistoryResult({
          key: "",
          events: [],
        });

        setHistoryError(error.message);
      },
    );

    return () => {
      active = false;
      stop();
    };
  }, [householdId, user?.uid, resultKey]);

  // Öppnar formuläret för en ny syssla.
  function openCreateModal() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setValue(2);
    setModalVisible(true);
  }

  // Öppnar formuläret för att ändra en syssla.
  function openEditModal(chore: Chore) {
    setEditingId(chore.id);
    setTitle(chore.title);
    setDescription(chore.description);
    setValue(chore.value);
    setModalVisible(true);
  }

  // Sparar sysslan i Firebase.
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
    } catch (error) {
      Alert.alert("Fel", String(error));
    } finally {
      setBusy(false);
    }
  }

  // Registrerar att användaren utfört sysslan.
  async function markDone(chore: Chore) {
    if (!householdId || busy) return;

    try {
      setBusy(true);

      await completeChore(householdId, chore.id);

      setDetailId(null);
    } catch (error) {
      Alert.alert("Fel", String(error));
    } finally {
      setBusy(false);
    }
  }

  // Raderar en syssla.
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
          } catch (error) {
            Alert.alert("Fel", String(error));
          }
        },
      },
    ]);
  }

  // Visas om användaren inte har ett hushåll.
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
      {/* Header */}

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
      </View>

      {/* Lista med sysslor */}

      <ScrollView style={styles.content} contentContainerStyle={styles.list}>
        {!!dataError && <Text style={styles.emptyText}>{dataError}</Text>}

        {!!historyError && <Text style={styles.emptyText}>{historyError}</Text>}

        {loading && <Text style={styles.emptyText}>Laddar sysslor...</Text>}

        {!loading && !dataError && chores.length === 0 && (
          <Text style={styles.emptyText}>Inga sysslor ännu.</Text>
        )}

        {chores.map((chore) => {
          const status = getChoreStatus(chore, history, now);

          return (
            <View key={chore.id} style={styles.choreCard}>
              <TouchableOpacity
                style={styles.choreContent}
                onPress={() =>
                  editMode ? openEditModal(chore) : setDetailId(chore.id)
                }
              >
                <View style={styles.choreInfo}>
                  <Text style={styles.choreTitle}>{chore.title}</Text>

                  {!editMode && (
                    <>
                      {historyReady ? (
                        <>
                          <Text style={styles.lastDone}>{status.lastText}</Text>

                          {status.overdue && (
                            <Text style={styles.overdue}>⚠ Försenad</Text>
                          )}

                          <View style={styles.performers}>
                            {status.performers.map((person) => (
                              <View
                                key={person.userId}
                                style={styles.performer}
                              >
                                <AvatarBadge avatarId={person.avatarId} />

                                <Text
                                  style={styles.performerName}
                                  numberOfLines={1}
                                >
                                  {person.userName}
                                </Text>
                              </View>
                            ))}
                          </View>
                        </>
                      ) : (
                        <Text style={styles.lastDone}>
                          {historyError
                            ? "Historiken kunde inte hämtas."
                            : "Laddar historik..."}
                        </Text>
                      )}
                    </>
                  )}
                </View>

                <Text style={styles.editIcon}>{editMode ? "✎" : "›"}</Text>
              </TouchableOpacity>

              {editMode && (
                <TouchableOpacity onPress={() => deleteChore(chore.id)}>
                  <Text style={styles.deleteText}>Ta bort</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </ScrollView>

      {/* Lägg till och ändra */}

      <View style={styles.bottomButtons}>
        <TouchableOpacity style={styles.actionButton} onPress={openCreateModal}>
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

      {/* Information om vald syssla */}

      <Modal
        visible={!!detail}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setDetailId(null)}
      >
        <SafeAreaView style={styles.modalScreen}>
          <ScrollView contentContainerStyle={styles.modalContent}>
            {detail && (
              <>
                <Text style={styles.modalTitle}>{detail.title}</Text>

                <View style={styles.settingCard}>
                  <Text style={styles.settingTitle}>Beskrivning</Text>

                  <Text style={styles.detailDescription}>
                    {detail.description || "Ingen beskrivning."}
                  </Text>
                </View>

                <View style={styles.settingCard}>
                  <Text style={styles.settingTitle}>Värde</Text>

                  <View style={styles.numberCircle}>
                    <Text style={styles.numberText}>{detail.value}</Text>
                  </View>
                </View>

                {historyReady && (
                  <>
                    <Text style={styles.lastDone}>
                      {getChoreStatus(detail, history, now).lastText}
                    </Text>

                    {getChoreStatus(detail, history, now).overdue && (
                      <Text style={styles.overdue}>⚠ Försenad</Text>
                    )}
                  </>
                )}

                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    disabled={busy}
                    onPress={() => setDetailId(null)}
                  >
                    <Text style={styles.actionText}>Stäng</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionButton,
                      styles.doneButton,
                      busy && styles.disabled,
                    ]}
                    disabled={busy}
                    onPress={() => markDone(detail)}
                  >
                    <Text style={styles.doneText}>
                      {busy ? "Sparar..." : "✓ Markera som gjord"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Skapa eller redigera en syssla */}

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
              maxLength={100}
            />

            <TextInput
              style={styles.descriptionInput}
              placeholder="Beskrivning"
              placeholderTextColor="#AAAAAA"
              value={description}
              onChangeText={setDescription}
              maxLength={1000}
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
  choreInfo: {
    flex: 1,
  },
  choreTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: "#222222",
  },
  lastDone: {
    fontSize: 13,
    color: "#666666",
    marginTop: 5,
  },
  overdue: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#C95B70",
    marginTop: 5,
  },
  performers: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 8,
  },
  performer: {
    alignItems: "center",
    maxWidth: 100,
  },
  performerName: {
    fontSize: 12,
    color: "#666666",
    marginTop: 4,
    maxWidth: 100,
  },
  editIcon: {
    fontSize: 28,
    color: "#888888",
    marginLeft: 10,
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
  detailDescription: {
    width: "100%",
    color: "#222222",
    fontSize: 16,
    lineHeight: 24,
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
    flexWrap: "wrap",
    gap: 12,
    marginTop: 25,
  },
  doneButton: {
    backgroundColor: "#327653",
  },
  doneText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  disabled: {
    opacity: 0.5,
  },
});
