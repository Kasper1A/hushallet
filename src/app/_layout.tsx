import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import * as SplashScreen from "expo-splash-screen";
import { useColorScheme } from "react-native";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />

      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

        <Stack.Screen name="login" options={{ title: "Logga in" }} />

        <Stack.Screen name="register" options={{ title: "Registrera konto" }} />

        <Stack.Screen
          name="join-requests"
          options={{ title: "Medlemsförfrågningar" }}
        />
      </Stack>
    </ThemeProvider>
  );
}
