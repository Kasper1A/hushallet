import { router } from "expo-router";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { useState } from "react";
import {
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity
} from "react-native";

import { auth } from "@/lib/firebase";

export default function RegisterScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function register() {
    if (!name.trim() || !email.trim() || !password) {
      Alert.alert("Fel", "Fyll i alla fält.");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Fel", "Lösenordet måste innehålla minst 6 tecken.");
      return;
    }

    try {
      setLoading(true);

      const result = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );

      await updateProfile(result.user, {
        displayName: name.trim(),
      });

      router.replace("/household");
    } catch (error) {
      console.error("Registreringsfel:", error);

      Alert.alert("Registreringen misslyckades", String(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Skapa konto</Text>

      <Text style={styles.subtitle}>Välkommen till Hushållet!</Text>

      <Text style={styles.label}>Namn</Text>

      <TextInput
        style={styles.input}
        placeholder="Ange ditt namn"
        placeholderTextColor="#888888"
        value={name}
        onChangeText={setName}
      />

      <Text style={styles.label}>E-postadress</Text>

      <TextInput
        style={styles.input}
        placeholder="Ange din e-postadress"
        placeholderTextColor="#888888"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />

      <Text style={styles.label}>Lösenord</Text>

      <TextInput
        style={styles.input}
        placeholder="Minst 6 tecken"
        placeholderTextColor="#888888"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <TouchableOpacity
        style={[styles.button, loading && styles.disabled]}
        onPress={register}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {loading ? "Registrerar..." : "Skapa konto"}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => router.replace("/login")}>
        <Text style={styles.link}>Har du redan ett konto? Logga in</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F4F7F5",
  },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 25,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#254D3C",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#666666",
    marginBottom: 30,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    color: "#254D3C",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DDDDDD",
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
    color: "#222222",
    fontSize: 16,
  },
  button: {
    backgroundColor: "#327653",
    padding: 17,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 10,
  },
  disabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
  },
  link: {
    textAlign: "center",
    marginTop: 25,
    color: "#327653",
    fontSize: 14,
  },
});
