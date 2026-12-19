import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import {
  Alert,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Household = {
  name: string;
  code: string;
};

export default function HomeScreen() {
  const [household, setHousehold] = useState<Household | null>(null);
  const [name, setName] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Hämtar sparat hushåll när appen startas
  useEffect(() => {
    loadHousehold();
  }, []);

  const loadHousehold = async () => {
    try {
      const saved = await AsyncStorage.getItem("household");

      if (saved) {
        const data: Household = JSON.parse(saved);

        setHousehold(data);
        setName(data.name);
      }
    } catch {
      Alert.alert("Fel", "Kunde inte hämta hushållet.");
    } finally {
      setIsLoading(false);
    }
  };

  // Genererar en slumpmässig sexsiffrig kod
  const generateCode = (): string => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  // Sparar hushållet
  const saveHousehold = async (data: Household) => {
    try {
      await AsyncStorage.setItem("household", JSON.stringify(data));

      setHousehold(data);
      setIsEditing(false);
    } catch {
      Alert.alert("Fel", "Kunde inte spara hushållet.");
    }
  };

  // Skapar ett nytt hushåll
  const createHousehold = async () => {
    if (!name.trim()) {
      Alert.alert("Fel", "Ange ett namn på hushållet.");
      return;
    }

    const newHousehold: Household = {
      name: name.trim(),
      code: generateCode(),
    };

    await saveHousehold(newHousehold);
  };

  // Ändrar hushållets namn
  const updateHouseholdName = async () => {
    if (!household) return;

    if (!name.trim()) {
      Alert.alert("Fel", "Namnet får inte vara tomt.");
      return;
    }

    const updatedHousehold: Household = {
      ...household,
      name: name.trim(),
    };

    await saveHousehold(updatedHousehold);
  };

  // Delar hushållets kod
  const shareCode = async () => {
    if (!household) return;

    try {
      await Share.share({
        message:
          `Gå med i hushållet ${household.name}! ` +
          `Hushållskod: ${household.code}`,
      });
    } catch {
      Alert.alert("Fel", "Kunde inte dela koden.");
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <Text>Laddar...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Hushållet</Text>

      {!household ? (
        <View style={styles.card}>
          <Text style={styles.heading}>Skapa ett hushåll</Text>

          <TextInput
            style={styles.input}
            placeholder="Hushållets namn"
            placeholderTextColor="#888"
            value={name}
            onChangeText={setName}
          />

          <TouchableOpacity style={styles.button} onPress={createHousehold}>
            <Text style={styles.buttonText}>Skapa hushåll</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.label}>Ditt hushåll</Text>

          {isEditing ? (
            <>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
              />

              <TouchableOpacity
                style={styles.button}
                onPress={updateHouseholdName}
              >
                <Text style={styles.buttonText}>Spara namn</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => {
                  setName(household.name);
                  setIsEditing(false);
                }}
              >
                <Text style={styles.secondaryText}>Avbryt</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.heading}>{household.name}</Text>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => setIsEditing(true)}
              >
                <Text style={styles.secondaryText}>Ändra namn</Text>
              </TouchableOpacity>
            </>
          )}

          <View style={styles.codeContainer}>
            <Text style={styles.label}>Hushållskod</Text>

            <Text style={styles.code}>{household.code}</Text>

            <Text style={styles.description}>
              Dela koden med andra i hushållet.
            </Text>
          </View>

          <TouchableOpacity style={styles.button} onPress={shareCode}>
            <Text style={styles.buttonText}>Dela hushållskod</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F5F7",
    padding: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 24,
    marginTop: 20,
  },
  card: {
    backgroundColor: "#FFFFFF",
    padding: 24,
    borderRadius: 16,
    gap: 16,
  },
  heading: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#222",
  },
  label: {
    fontSize: 15,
    color: "#666",
  },
  input: {
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: "#222",
    backgroundColor: "#FAFAFA",
  },
  button: {
    backgroundColor: "#52796F",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  secondaryButton: {
    padding: 10,
    alignItems: "center",
  },
  secondaryText: {
    color: "#52796F",
    fontSize: 16,
    fontWeight: "600",
  },
  codeContainer: {
    backgroundColor: "#EEF4F1",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  code: {
    fontSize: 36,
    fontWeight: "bold",
    letterSpacing: 6,
    color: "#52796F",
  },
  description: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
});
