import React, { useState } from "react";
import { View, StyleSheet, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useNavigation } from "@react-navigation/native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";

import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { TextInput } from "@/components/TextInput";
import { Button } from "@/components/Button";
import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/query-client";
import { Spacing } from "@/constants/theme";

export default function AddClientScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme } = useTheme();
  const { trainerData } = useAuth();
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  const mutation = useMutation({
    mutationFn: async (data: { name: string; email?: string; phone?: string }) => {
      const response = await apiRequest("POST", "/api/clients", {
        ...data,
        trainerId: trainerData?.id,
      });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/trainers", trainerData?.id, "clients"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      navigation.navigate("ClientDetail", { clientId: data.client.id });
    },
    onError: (err: any) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(err.message || "Fehler beim Erstellen des Kunden");
    },
  });

  const handleSubmit = () => {
    if (!name.trim()) {
      setError("Bitte gib einen Namen ein");
      return;
    }
    setError("");
    mutation.mutate({
      name: name.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
    });
  };

  return (
    <KeyboardAwareScrollViewCompat
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: headerHeight + Spacing.xl,
          paddingBottom: insets.bottom + Spacing["3xl"],
        },
      ]}
    >
      <ThemedText type="h2" style={styles.title}>
        Neuer Kunde
      </ThemedText>
      <ThemedText style={[styles.subtitle, { color: theme.textSecondary }]}>
        Füge einen neuen Kunden hinzu. Der Kunde erhält einen QR-Code zum Anmelden.
      </ThemedText>

      <TextInput
        label="Name *"
        placeholder="Vor- und Nachname"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        icon="user"
      />

      <TextInput
        label="E-Mail (optional)"
        placeholder="kunde@beispiel.de"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        icon="mail"
      />

      <TextInput
        label="Telefon (optional)"
        placeholder="+49 123 456789"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        icon="phone"
      />

      {error ? (
        <ThemedText style={[styles.error, { color: theme.error }]}>
          {error}
        </ThemedText>
      ) : null}

      <Button
        onPress={handleSubmit}
        disabled={mutation.isPending}
        style={styles.button}
      >
        {mutation.isPending ? "Wird erstellt..." : "Kunde erstellen"}
      </Button>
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
  title: {
    marginBottom: Spacing.sm,
  },
  subtitle: {
    marginBottom: Spacing["2xl"],
  },
  error: {
    marginBottom: Spacing.md,
    textAlign: "center",
  },
  button: {
    marginTop: Spacing.md,
  },
});
