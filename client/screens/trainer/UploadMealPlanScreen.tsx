import React, { useState } from "react";
import { View, StyleSheet, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { useTheme } from "@/hooks/useTheme";
import { getApiUrl } from "@/lib/query-client";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";

type ParamList = {
  UploadMealPlan: { clientId: string };
};

export default function UploadMealPlanScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme, isDark } = useTheme();
  const route = useRoute<RouteProp<ParamList, "UploadMealPlan">>();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { clientId } = route.params;

  const [selectedFile, setSelectedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedFile(result.assets[0]);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (error) {
      Alert.alert("Fehler", "Dokument konnte nicht ausgewählt werden.");
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      Alert.alert("Fehler", "Bitte wähle zuerst eine PDF-Datei aus.");
      return;
    }

    setIsUploading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const formData = new FormData();
      formData.append("file", {
        uri: selectedFile.uri,
        type: "application/pdf",
        name: selectedFile.name,
      } as any);
      formData.append("clientId", clientId);

      const response = await fetch(`${getApiUrl()}api/meal-plans/upload`, {
        method: "POST",
        body: formData,
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Erfolg", "Ernährungsplan wurde hochgeladen und verarbeitet.", [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Fehler", "Upload fehlgeschlagen. Bitte versuche es erneut.");
    } finally {
      setIsUploading(false);
    }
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
        Ernährungsplan hochladen
      </ThemedText>
      <ThemedText style={[styles.subtitle, { color: theme.textSecondary }]}>
        Lade eine PDF-Datei hoch. Der Plan wird automatisch analysiert und für deinen Kunden aufbereitet.
      </ThemedText>

      <Card
        style={[
          styles.uploadCard,
          { borderColor: selectedFile ? theme.primary : theme.border },
          isDark ? null : Shadows.card,
        ]}
        onPress={handlePickDocument}
      >
        <View style={styles.uploadContent}>
          <View style={[styles.iconContainer, { backgroundColor: theme.primary + "15" }]}>
            <Feather
              name={selectedFile ? "check-circle" : "upload"}
              size={32}
              color={theme.primary}
            />
          </View>
          {selectedFile ? (
            <>
              <ThemedText style={styles.fileName}>{selectedFile.name}</ThemedText>
              <ThemedText style={[styles.fileSize, { color: theme.textSecondary }]}>
                Tippen zum Ändern
              </ThemedText>
            </>
          ) : (
            <>
              <ThemedText style={styles.uploadText}>PDF-Datei auswählen</ThemedText>
              <ThemedText style={[styles.uploadHint, { color: theme.textSecondary }]}>
                Tippen zum Durchsuchen
              </ThemedText>
            </>
          )}
        </View>
      </Card>

      <View style={styles.infoCard}>
        <Feather name="info" size={20} color={theme.primary} />
        <ThemedText style={[styles.infoText, { color: theme.textSecondary }]}>
          Unterstützt werden Ernährungspläne im Format wie im Beispiel. Die Mahlzeiten werden automatisch erkannt und den Tagen zugeordnet.
        </ThemedText>
      </View>

      <Button
        onPress={handleUpload}
        disabled={!selectedFile || isUploading}
        style={styles.uploadButton}
      >
        {isUploading ? "Wird hochgeladen..." : "Hochladen"}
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
    lineHeight: 22,
  },
  uploadCard: {
    borderWidth: 2,
    borderStyle: "dashed",
    marginBottom: Spacing.xl,
  },
  uploadContent: {
    alignItems: "center",
    paddingVertical: Spacing.xl,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.lg,
  },
  uploadText: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  uploadHint: {
    fontSize: 14,
  },
  fileName: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 4,
    textAlign: "center",
  },
  fileSize: {
    fontSize: 13,
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
  },
  uploadButton: {
    marginTop: Spacing.md,
  },
});
