import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import * as FirebaseAuth from "firebase/auth";
import { getAuth, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { Platform } from "react-native";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCErUiwW_VC9pHPw7YzxrSlmuN1pWyIByI",
  authDomain: "hushallet-97fe4.firebaseapp.com",
  projectId: "hushallet-97fe4",
  storageBucket: "hushallet-97fe4.firebasestorage.app",
  messagingSenderId: "861994287426",
  appId: "1:861994287426:web:01c4baac7f4a315efc88db",
  measurementId: "G-07CVF39Z2Z",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const db = getFirestore(app);

function setupAuth() {
  if (Platform.OS === "web") {
    return getAuth(app);
  }

  try {
    const { getReactNativePersistence } =
      FirebaseAuth as typeof FirebaseAuth & {
        getReactNativePersistence: (
          storage: typeof AsyncStorage,
        ) => FirebaseAuth.Persistence;
      };

    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch (error: any) {
    if (error.code === "auth/already-initialized") {
      return getAuth(app);
    }

    throw error;
  }
}

export const auth = setupAuth();
