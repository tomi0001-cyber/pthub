import React, { useState, useEffect } from "react";
import { View, StyleSheet, Image, Pressable, Platform, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { Feather } from "@expo/vector-icons";

import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { ThemedText } from "@/components/ThemedText";
import { TextInput } from "@/components/TextInput";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { Spacing, BorderRadius } from "@/constants/theme";

const BIOMETRIC_CREDENTIALS_KEY = "trainerhub_biometric_credentials";

type Mode = "client" | "login" | "register";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { loginTrainer, registerTrainer, loginClient } = useAuth();

  const [mode, setMode] = useState<Mode>("client");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [hasSavedCredentials, setHasSavedCredentials] = useState(false);

  useEffect(() => {
    checkBiometricAvailability();
  }, []);

  const checkBiometricAvailability = async () => {
    if (Platform.OS === "web") {
      setBiometricAvailable(false);
      return;
    }

    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setBiometricAvailable(compatible && enrolled);

      if (compatible && enrolled) {
        const saved = await SecureStore.getItemAsync(BIOMETRIC_CREDENTIALS_KEY);
        setHasSavedCredentials(!!saved);
      }
    } catch (err) {
      console.error("Biometric check error:", err);
      setBiometricAvailable(false);
    }
  };

  const handleBiometricLogin = async (isClient: boolean) => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Mit Face ID / Fingerabdruck anmelden",
        cancelLabel: "Abbrechen",
        disableDeviceFallback: false,
      });

      if (result.success) {
        const savedData = await SecureStore.getItemAsync(BIOMETRIC_CREDENTIALS_KEY);
        if (savedData) {
          const credentials = JSON.parse(savedData);
          setIsLoading(true);
          
          if (isClient && credentials.accessCode) {
            await loginClient(credentials.accessCode);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } else if (!isClient && credentials.email && credentials.password) {
            await loginTrainer(credentials.email, credentials.password);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } else {
            setError("Keine gespeicherten Anmeldedaten gefunden");
          }
        } else {
          setError("Bitte melde dich zuerst normal an");
        }
      }
    } catch (err: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(err.message || "Biometrische Anmeldung fehlgeschlagen");
    } finally {
      setIsLoading(false);
    }
  };

  const saveCredentialsForBiometric = async (isClient: boolean) => {
    if (Platform.OS === "web" || !biometricAvailable) return;

    try {
      const existingData = await SecureStore.getItemAsync(BIOMETRIC_CREDENTIALS_KEY);
      const credentials = existingData ? JSON.parse(existingData) : {};

      if (isClient) {
        credentials.accessCode = accessCode.trim();
      } else {
        credentials.email = email.trim();
        credentials.password = password;
      }

      await SecureStore.setItemAsync(BIOMETRIC_CREDENTIALS_KEY, JSON.stringify(credentials));
      setHasSavedCredentials(true);
    } catch (err) {
      console.error("Error saving credentials:", err);
    }
  };

  const handleForgotPassword = () => {
    if (Platform.OS === "web") {
      window.alert(
        "Passwort zurücksetzen: Bitte kontaktiere den Support unter support@trainerhub.de"
      );
    } else {
      Alert.alert(
        "Passwort vergessen?",
        "Bitte kontaktiere den Support unter support@trainerhub.de, um dein Passwort zurückzusetzen.",
        [{ text: "OK" }]
      );
    }
  };

  const handleSubmit = async () => {
    setError("");
    setIsLoading(true);

    try {
      if (mode === "client") {
        if (!accessCode.trim()) {
          setError("Bitte gib deinen Zugangscode ein");
          setIsLoading(false);
          return;
        }
        await loginClient(accessCode.trim());
        await saveCredentialsForBiometric(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else if (mode === "login") {
        if (!email.trim() || !password.trim()) {
          setError("Bitte alle Felder ausfüllen");
          setIsLoading(false);
          return;
        }
        await loginTrainer(email.trim(), password);
        await saveCredentialsForBiometric(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        if (!email.trim() || !password.trim() || !name.trim()) {
          setError("Bitte alle Felder ausfüllen");
          setIsLoading(false);
          return;
        }
        await registerTrainer(email.trim(), password, name.trim());
        await saveCredentialsForBiometric(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(err.message || "Ein Fehler ist aufgetreten");
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = (newMode: Mode) => {
    setMode(newMode);
    setError("");
  };

  return (
    <KeyboardAwareScrollViewCompat
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing["4xl"], paddingBottom: insets.bottom + Spacing["3xl"] },
      ]}
    >
      <View style={styles.logoContainer}>
        <Image
          source={require("../../assets/images/icon.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <ThemedText type="h1" style={styles.appName}>
          TrainerHub
        </ThemedText>
        <ThemedText style={[styles.tagline, { color: theme.textSecondary }]}>
          Deine Fitness-Begleitung
        </ThemedText>
      </View>

      <View style={styles.tabContainer}>
        <Pressable
          style={[
            styles.tab,
            mode === "client" && { backgroundColor: theme.primary },
          ]}
          onPress={() => switchMode("client")}
        >
          <ThemedText
            style={[
              styles.tabText,
              { color: mode === "client" ? "#fff" : theme.textSecondary },
            ]}
          >
            Kunde
          </ThemedText>
        </Pressable>
        <Pressable
          style={[
            styles.tab,
            mode !== "client" && { backgroundColor: theme.primary },
          ]}
          onPress={() => switchMode("login")}
        >
          <ThemedText
            style={[
              styles.tabText,
              { color: mode !== "client" ? "#fff" : theme.textSecondary },
            ]}
          >
            Trainer
          </ThemedText>
        </Pressable>
      </View>

      {mode === "client" ? (
        <View style={styles.form}>
          <ThemedText type="h3" style={styles.formTitle}>
            Mit Code anmelden
          </ThemedText>
          <ThemedText style={[styles.formSubtitle, { color: theme.textSecondary }]}>
            Gib den Code ein, den du von deinem Trainer erhalten hast
          </ThemedText>

          <TextInput
            label="Zugangscode"
            placeholder="z.B. ABC123XY"
            value={accessCode}
            onChangeText={setAccessCode}
            autoCapitalize="characters"
            icon="key"
          />

          {error ? (
            <ThemedText style={[styles.error, { color: theme.error }]}>
              {error}
            </ThemedText>
          ) : null}

          <Button onPress={handleSubmit} disabled={isLoading} style={styles.button}>
            {isLoading ? "Wird geprüft..." : "Anmelden"}
          </Button>

          {biometricAvailable && hasSavedCredentials ? (
            <Pressable
              style={[styles.biometricButton, { borderColor: theme.border }]}
              onPress={() => handleBiometricLogin(true)}
            >
              <Feather name="smartphone" size={20} color={theme.primary} />
              <ThemedText style={[styles.biometricText, { color: theme.primary }]}>
                Mit Face ID / Fingerabdruck anmelden
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={styles.form}>
          <ThemedText type="h3" style={styles.formTitle}>
            {mode === "login" ? "Trainer Login" : "Konto erstellen"}
          </ThemedText>

          {mode === "register" ? (
            <TextInput
              label="Dein Name"
              placeholder="Max Mustermann"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              icon="user"
            />
          ) : null}

          <TextInput
            label="E-Mail"
            placeholder="trainer@beispiel.de"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            icon="mail"
          />

          <TextInput
            label="Passwort"
            placeholder="Mindestens 6 Zeichen"
            value={password}
            onChangeText={setPassword}
            isPassword
            icon="lock"
          />

          {error ? (
            <ThemedText style={[styles.error, { color: theme.error }]}>
              {error}
            </ThemedText>
          ) : null}

          <Button onPress={handleSubmit} disabled={isLoading} style={styles.button}>
            {isLoading
              ? "Wird geladen..."
              : mode === "login"
              ? "Anmelden"
              : "Registrieren"}
          </Button>

          {biometricAvailable && hasSavedCredentials && mode === "login" ? (
            <Pressable
              style={[styles.biometricButton, { borderColor: theme.border }]}
              onPress={() => handleBiometricLogin(false)}
            >
              <Feather name="smartphone" size={20} color={theme.primary} />
              <ThemedText style={[styles.biometricText, { color: theme.primary }]}>
                Mit Face ID / Fingerabdruck anmelden
              </ThemedText>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => switchMode(mode === "login" ? "register" : "login")}
            style={styles.switchMode}
          >
            <ThemedText style={{ color: theme.textSecondary }}>
              {mode === "login"
                ? "Noch kein Konto? "
                : "Bereits registriert? "}
            </ThemedText>
            <ThemedText style={{ color: theme.primary, fontWeight: "600" }}>
              {mode === "login" ? "Registrieren" : "Anmelden"}
            </ThemedText>
          </Pressable>

          {mode === "login" ? (
            <Pressable onPress={handleForgotPassword} style={styles.forgotPassword}>
              <ThemedText style={[styles.forgotPasswordText, { color: theme.textSecondary }]}>
                Passwort vergessen?
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      )}
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.xl,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: Spacing["3xl"],
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: Spacing.md,
  },
  appName: {
    marginBottom: Spacing.xs,
  },
  tagline: {
    fontSize: 16,
  },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: BorderRadius.full,
    padding: 4,
    marginBottom: Spacing["2xl"],
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
    alignItems: "center",
  },
  tabText: {
    fontWeight: "600",
    fontSize: 15,
  },
  form: {
    marginTop: Spacing.md,
  },
  formTitle: {
    marginBottom: Spacing.sm,
  },
  formSubtitle: {
    marginBottom: Spacing.xl,
  },
  error: {
    marginBottom: Spacing.md,
    textAlign: "center",
  },
  button: {
    marginTop: Spacing.md,
  },
  switchMode: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: Spacing.xl,
  },
  biometricButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
  },
  biometricText: {
    fontWeight: "500",
    fontSize: 14,
  },
  forgotPassword: {
    alignItems: "center",
    marginTop: Spacing.md,
  },
  forgotPasswordText: {
    fontSize: 14,
  },
});
