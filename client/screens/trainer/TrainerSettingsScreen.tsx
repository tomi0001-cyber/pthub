import React, { useState } from "react";
import { View, StyleSheet, Pressable, Image, Alert, Platform, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { TrainerStackParamList } from "@/navigation/TrainerStackNavigator";

import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { ThemedText } from "@/components/ThemedText";
import { TextInput } from "@/components/TextInput";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";

const defaultLogo = require("../../../assets/images/default-trainer-logo.png");

const BRAND_COLORS = [
  "#E63946",
  "#FF5A5F",
  "#FF6B35",
  "#FF9500",
  "#C0392B",
  "#D63384",
  "#8B0000",
  "#FF4500",
];

export default function TrainerSettingsScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const navigation = useNavigation<NativeStackNavigationProp<TrainerStackParamList>>();
  const { theme, isDark } = useTheme();
  const { trainerData, updateTrainerData, logout } = useAuth();

  const [studioName, setStudioName] = useState(trainerData?.studioName || "");
  const [selectedColor, setSelectedColor] = useState(trainerData?.primaryColor || "#E63946");
  const [logoUri, setLogoUri] = useState<string | null>(trainerData?.logoUrl || null);
  const [pendingLogoUri, setPendingLogoUri] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  const getFullLogoUrl = (url: string | null) => {
    if (!url) return null;
    if (url.startsWith("http") || url.startsWith("file://")) return url;
    return `${getApiUrl()}${url}`;
  };

  const handlePickLogo = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (!permissionResult.granted) {
      Alert.alert("Berechtigung erforderlich", "Bitte erlaube den Zugriff auf deine Fotos.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      const localUri = result.assets[0].uri;
      setPendingLogoUri(localUri);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      
      // Upload the logo immediately
      await uploadLogo(localUri);
    }
  };

  const uploadLogo = async (localUri: string) => {
    if (!trainerData?.id) return;
    
    setIsUploadingLogo(true);
    try {
      const baseUrl = getApiUrl();
      const uploadUrl = `${baseUrl}api/trainers/${trainerData.id}/upload-logo`;

      const formData = new FormData();
      
      if (Platform.OS === "web") {
        // On web, fetch the blob and append it
        const response = await fetch(localUri);
        const blob = await response.blob();
        formData.append("logo", blob, "logo.png");
      } else {
        // On native (iOS/Android), use the standard React Native FormData format
        // This is more reliable in production builds than FileSystem.File
        const filename = localUri.split("/").pop() || "logo.png";
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : "image/jpeg";
        
        formData.append("logo", {
          uri: localUri,
          name: filename,
          type: type,
        } as any);
      }

      const uploadResponse = await fetch(uploadUrl, {
        method: "POST",
        body: formData,
      });

      if (!uploadResponse.ok) {
        const errorText = await uploadResponse.text();
        console.error("Upload response error:", errorText);
        throw new Error("Upload failed");
      }

      const data = await uploadResponse.json();
      setLogoUri(data.logoUrl);
      setPendingLogoUri(null);
      
      updateTrainerData({ logoUrl: data.logoUrl });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error("Logo upload error:", error);
      setPendingLogoUri(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Fehler", "Logo konnte nicht hochgeladen werden.");
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleSave = async () => {
    if (!trainerData?.id) return;
    
    setIsSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    try {
      // Save to database (logo is already uploaded separately)
      await apiRequest("PATCH", `/api/trainers/${trainerData.id}`, {
        studioName: studioName || null,
        primaryColor: selectedColor,
      });
      
      // Update local state
      updateTrainerData({
        studioName,
        primaryColor: selectedColor,
      });
      
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Gespeichert", "Deine Einstellungen wurden aktualisiert.");
    } catch (error) {
      console.error("Save settings error:", error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Fehler", "Einstellungen konnten nicht gespeichert werden.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    if (Platform.OS === "web") {
      // Use browser confirm for web
      const confirmed = window.confirm("Möchtest du dich wirklich abmelden?");
      if (confirmed) {
        logout();
      }
    } else {
      Alert.alert(
        "Abmelden",
        "Möchtest du dich wirklich abmelden?",
        [
          { text: "Abbrechen", style: "cancel" },
          {
            text: "Abmelden",
            style: "destructive",
            onPress: () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              logout();
            },
          },
        ]
      );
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
      <ThemedText type="h2" style={styles.sectionTitle}>
        Dein Branding
      </ThemedText>
      <ThemedText style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
        Passe das Erscheinungsbild für deine Kunden an
      </ThemedText>

      <Card style={isDark ? styles.logoCard : { ...styles.logoCard, ...Shadows.card }}>
        <Pressable style={styles.logoContainer} onPress={handlePickLogo} disabled={isUploadingLogo}>
          {pendingLogoUri ? (
            <Image source={{ uri: pendingLogoUri }} style={[styles.logo, { opacity: 0.5 }]} />
          ) : logoUri ? (
            <Image source={{ uri: getFullLogoUrl(logoUri) || undefined }} style={styles.logo} />
          ) : (
            <Image source={defaultLogo} style={styles.logo} />
          )}
          {isUploadingLogo ? (
            <View style={[styles.editBadge, { backgroundColor: theme.primary }]}>
              <ActivityIndicator size="small" color="#fff" />
            </View>
          ) : (
            <View style={[styles.editBadge, { backgroundColor: theme.primary }]}>
              <Feather name="edit-2" size={14} color="#fff" />
            </View>
          )}
        </Pressable>
        <ThemedText style={styles.logoHint}>
          {isUploadingLogo ? "Logo wird hochgeladen..." : "Logo antippen zum Ändern"}
        </ThemedText>
      </Card>

      <TextInput
        label="Studio-/Firmenname"
        placeholder="z.B. FitLife Studio"
        value={studioName}
        onChangeText={setStudioName}
        icon="home"
      />

      <ThemedText type="h4" style={styles.colorTitle}>
        Markenfarbe
      </ThemedText>
      <View style={styles.colorGrid}>
        {BRAND_COLORS.map((color) => (
          <Pressable
            key={color}
            style={[
              styles.colorOption,
              { backgroundColor: color },
              selectedColor === color && styles.colorOptionSelected,
            ]}
            onPress={() => {
              setSelectedColor(color);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
          >
            {selectedColor === color ? (
              <Feather name="check" size={20} color="#fff" />
            ) : null}
          </Pressable>
        ))}
      </View>

      <Button onPress={handleSave} disabled={isSaving} style={styles.saveButton}>
        {isSaving ? "Wird gespeichert..." : "Einstellungen speichern"}
      </Button>

      <View style={styles.divider} />

      <ThemedText type="h4" style={styles.accountTitle}>
        Konto
      </ThemedText>
      <ThemedText style={[styles.accountEmail, { color: theme.textSecondary }]}>
        {trainerData?.email}
      </ThemedText>

      <Pressable
        style={[styles.logoutButton, { borderColor: theme.error }]}
        onPress={handleLogout}
      >
        <Feather name="log-out" size={18} color={theme.error} />
        <ThemedText style={[styles.logoutText, { color: theme.error }]}>
          Abmelden
        </ThemedText>
      </Pressable>

      <Pressable
        style={styles.impressumLink}
        onPress={() => navigation.navigate("Impressum")}
      >
        <ThemedText style={[styles.impressumText, { color: theme.textSecondary }]}>
          Impressum
        </ThemedText>
      </Pressable>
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
  sectionTitle: {
    marginBottom: Spacing.xs,
  },
  sectionSubtitle: {
    marginBottom: Spacing.xl,
  },
  logoCard: {
    alignItems: "center",
    paddingVertical: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  logoContainer: {
    position: "relative",
  },
  logo: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  editBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#fff",
  },
  logoHint: {
    marginTop: Spacing.md,
    fontSize: 13,
    opacity: 0.6,
  },
  colorTitle: {
    marginBottom: Spacing.md,
  },
  colorGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  colorOption: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  colorOptionSelected: {
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.5)",
  },
  saveButton: {
    marginTop: Spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
    marginVertical: Spacing["2xl"],
  },
  accountTitle: {
    marginBottom: Spacing.xs,
  },
  accountEmail: {
    marginBottom: Spacing.lg,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.lg,
    borderWidth: 1.5,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  logoutText: {
    fontWeight: "600",
  },
  impressumLink: {
    alignItems: "center",
    marginTop: Spacing.xl,
  },
  impressumText: {
    fontSize: 14,
  },
});
