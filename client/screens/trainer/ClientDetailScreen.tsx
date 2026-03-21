import React, { useState } from "react";
import { View, StyleSheet, Pressable, Share, Platform, Modal, Alert, Linking } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { ThemedText } from "@/components/ThemedText";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { getApiUrl, apiRequest } from "@/lib/query-client";

type ParamList = {
  ClientDetail: { clientId: string };
};

interface ClientData {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  accessCode: string;
  isArchived: boolean;
  hasMealPlan: boolean;
  hasBodyComposition: boolean;
  appointmentsCount: number;
}

const formatPhoneNumber = (phone: string): string => {
  // Remove all non-digit characters except +
  const cleaned = phone.replace(/[^\d+]/g, "");
  
  // Format German phone numbers: +49 XXX XXXX XXXX
  if (cleaned.startsWith("+49")) {
    const rest = cleaned.slice(3);
    const parts = [];
    for (let i = 0; i < rest.length; i += 4) {
      parts.push(rest.slice(i, i + 4));
    }
    return `+49 ${parts.join(" ")}`;
  }
  
  // Format other numbers with spaces every 4 digits
  if (cleaned.startsWith("+")) {
    const countryCode = cleaned.slice(0, 3);
    const rest = cleaned.slice(3);
    const parts = [];
    for (let i = 0; i < rest.length; i += 4) {
      parts.push(rest.slice(i, i + 4));
    }
    return `${countryCode} ${parts.join(" ")}`;
  }
  
  // No country code - just add spaces
  const parts = [];
  for (let i = 0; i < cleaned.length; i += 4) {
    parts.push(cleaned.slice(i, i + 4));
  }
  return parts.join(" ");
};

export default function ClientDetailScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme, isDark } = useTheme();
  const route = useRoute<RouteProp<ParamList, "ClientDetail">>();
  const navigation = useNavigation<any>();
  const { clientId } = route.params;
  const { trainerData } = useAuth();
  const queryClient = useQueryClient();
  
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(0);

  const { data: client, isLoading, refetch } = useQuery<ClientData>({
    queryKey: ["/api/clients", clientId],
    enabled: !!clientId,
  });
  
  const archiveMutation = useMutation({
    mutationFn: async (isArchived: boolean) => {
      return apiRequest("PATCH", `/api/clients/${clientId}/archive`, { isArchived });
    },
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ["/api/trainers", trainerData?.id, "clients"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
  });
  
  const deleteMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("DELETE", `/api/clients/${clientId}`);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trainers", trainerData?.id, "clients"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      navigation.goBack();
    },
    onError: (error) => {
      console.error("Delete client error:", error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });
  
  const handleCloseDeleteModal = () => {
    setShowDeleteModal(false);
    setDeleteConfirmStep(0);
  };
  
  const handleConfirmDelete = () => {
    setShowDeleteModal(false);
    setDeleteConfirmStep(0);
    deleteMutation.mutate();
  };

  const handleShareQRCode = async () => {
    if (!client) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    const message = `Dein Zugangscode für TrainerHub: ${client.accessCode}\n\nLade dir die App herunter und melde dich mit diesem Code an.`;
    
    try {
      await Share.share({
        message,
        title: "TrainerHub Zugangscode",
      });
    } catch (error) {
      console.error("Share error:", error);
    }
  };

  if (isLoading) {
    return <LoadingScreen message="Lade Kundendaten..." />;
  }

  if (!client) {
    return (
      <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
        <ThemedText>Kunde nicht gefunden</ThemedText>
      </View>
    );
  }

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
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: theme.primary + "20" }]}>
          <ThemedText style={[styles.initials, { color: theme.primary }]}>
            {client.name
              .split(" ")
              .map((n) => n[0])
              .join("")
              .toUpperCase()
              .slice(0, 2)}
          </ThemedText>
        </View>
        <ThemedText type="h2">{client.name}</ThemedText>
        {client.email ? (
          <ThemedText style={[styles.contactInfo, { color: theme.textSecondary }]}>
            {client.email}
          </ThemedText>
        ) : null}
        {client.phone ? (
          <Pressable 
            onPress={() => Linking.openURL(`tel:${client.phone}`)}
            style={styles.phoneLink}
          >
            <Feather name="phone" size={14} color={theme.primary} />
            <ThemedText style={[styles.contactInfo, { color: theme.primary }]}>
              {formatPhoneNumber(client.phone)}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>

      <View
        style={[
          styles.qrContainer,
          { backgroundColor: theme.backgroundDefault },
          isDark ? null : Shadows.card,
        ]}
      >
        <ThemedText type="h4" style={styles.qrTitle}>
          Zugangscode für deinen Kunden
        </ThemedText>
        <Pressable
          style={[styles.shareButton, { backgroundColor: theme.primary }]}
          onPress={handleShareQRCode}
        >
          <Feather name="share-2" size={18} color="#fff" />
          <ThemedText style={styles.shareButtonText}>
            {client.accessCode}
          </ThemedText>
        </Pressable>
      </View>

      <ThemedText type="h4" style={styles.sectionTitle}>
        Dokumente verwalten
      </ThemedText>

      <Card
        style={[styles.actionCard, isDark ? null : Shadows.card]}
        onPress={() => navigation.navigate("MealPlanEditor", { clientId })}
      >
        <View style={styles.actionCardContent}>
          <View style={[styles.actionIcon, { backgroundColor: theme.success + "20" }]}>
            <Feather name="edit-3" size={20} color={theme.success} />
          </View>
          <View style={styles.actionInfo}>
            <ThemedText type="h4">Ernährungsplan</ThemedText>
            <ThemedText style={{ color: theme.textSecondary }}>
              {client.hasMealPlan ? "Bearbeiten" : "Erstellen"}
            </ThemedText>
          </View>
          <Feather name="chevron-right" size={20} color={theme.textSecondary} />
        </View>
      </Card>

      <Card
        style={[styles.actionCard, isDark ? null : Shadows.card]}
        onPress={() => navigation.navigate("UploadBodyComposition", { clientId })}
      >
        <View style={styles.actionCardContent}>
          <View style={[styles.actionIcon, { backgroundColor: theme.primary + "20" }]}>
            <Feather name="activity" size={20} color={theme.primary} />
          </View>
          <View style={styles.actionInfo}>
            <ThemedText type="h4">Körperanalyse</ThemedText>
            <ThemedText style={{ color: theme.textSecondary }}>
              {client.hasBodyComposition ? "Messung vorhanden" : "Noch keine Messung"}
            </ThemedText>
          </View>
          <Feather name="chevron-right" size={20} color={theme.textSecondary} />
        </View>
      </Card>

      <Card
        style={[styles.actionCard, isDark ? null : Shadows.card]}
        onPress={() => navigation.navigate("ManageAppointments", { clientId })}
      >
        <View style={styles.actionCardContent}>
          <View style={[styles.actionIcon, { backgroundColor: theme.warning + "20" }]}>
            <Feather name="calendar" size={20} color={theme.warning} />
          </View>
          <View style={styles.actionInfo}>
            <ThemedText type="h4">Termine</ThemedText>
            <ThemedText style={{ color: theme.textSecondary }}>
              {client.appointmentsCount > 0
                ? `${client.appointmentsCount} Termine geplant`
                : "Keine Termine"}
            </ThemedText>
          </View>
          <Feather name="chevron-right" size={20} color={theme.textSecondary} />
        </View>
      </Card>

      <Card
        style={[styles.actionCard, isDark ? null : Shadows.card]}
        onPress={() => navigation.navigate("ClientFoodDiary", { clientId })}
      >
        <View style={styles.actionCardContent}>
          <View style={[styles.actionIcon, { backgroundColor: theme.error + "20" }]}>
            <Feather name="book-open" size={20} color={theme.error} />
          </View>
          <View style={styles.actionInfo}>
            <ThemedText type="h4">Ernährungstagebuch</ThemedText>
            <ThemedText style={{ color: theme.textSecondary }}>
              Alle Einträge des Kunden
            </ThemedText>
          </View>
          <Feather name="chevron-right" size={20} color={theme.textSecondary} />
        </View>
      </Card>

      <Card
        style={[styles.actionCard, isDark ? null : Shadows.card]}
        onPress={() => navigation.navigate("ClientPackages", { clientId })}
      >
        <View style={styles.actionCardContent}>
          <View style={[styles.actionIcon, { backgroundColor: theme.primary + "15" }]}>
            <Feather name="package" size={20} color={theme.primary} />
          </View>
          <View style={styles.actionInfo}>
            <ThemedText type="h4">Trainingspakete</ThemedText>
            <ThemedText style={{ color: theme.textSecondary }}>
              Pakete verwalten & Historie
            </ThemedText>
          </View>
          <Feather name="chevron-right" size={20} color={theme.textSecondary} />
        </View>
      </Card>

      <ThemedText type="h4" style={[styles.sectionTitle, { marginTop: Spacing.xl }]}>
        Kundenverwaltung
      </ThemedText>

      <Card
        style={[styles.actionCard, isDark ? null : Shadows.card]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          archiveMutation.mutate(!client.isArchived);
        }}
      >
        <View style={styles.actionCardContent}>
          <View style={[styles.actionIcon, { backgroundColor: client.isArchived ? theme.success + "20" : theme.warning + "15" }]}>
            <Feather name={client.isArchived ? "user-check" : "archive"} size={20} color={client.isArchived ? theme.success : theme.warning} />
          </View>
          <View style={styles.actionInfo}>
            <ThemedText type="h4">{client.isArchived ? "Wiederherstellen" : "Archivieren"}</ThemedText>
            <ThemedText style={{ color: theme.textSecondary }}>
              {client.isArchived ? "Kunde aus dem Archiv holen" : "Kunde ins Archiv verschieben"}
            </ThemedText>
          </View>
          <Feather name="chevron-right" size={20} color={theme.textSecondary} />
        </View>
      </Card>

      <Card
        style={[styles.actionCard, isDark ? null : Shadows.card]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          setDeleteConfirmStep(1);
          setShowDeleteModal(true);
        }}
      >
        <View style={styles.actionCardContent}>
          <View style={[styles.actionIcon, { backgroundColor: theme.error + "15" }]}>
            <Feather name="trash-2" size={20} color={theme.error} />
          </View>
          <View style={styles.actionInfo}>
            <ThemedText type="h4" style={{ color: theme.error }}>Kunde löschen</ThemedText>
            <ThemedText style={{ color: theme.textSecondary }}>
              Alle Daten unwiderruflich entfernen
            </ThemedText>
          </View>
          <Feather name="chevron-right" size={20} color={theme.textSecondary} />
        </View>
      </Card>

      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={handleCloseDeleteModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.backgroundDefault }]}>
            <View style={styles.modalHeader}>
              <Feather name="alert-triangle" size={48} color={theme.error} />
            </View>
            
            {deleteConfirmStep === 1 ? (
              <>
                <ThemedText type="h3" style={styles.modalTitle}>
                  Kunde löschen?
                </ThemedText>
                <ThemedText style={[styles.modalMessage, { color: theme.textSecondary }]}>
                  Möchtest du {client.name} wirklich löschen? Alle Daten werden unwiderruflich entfernt.
                </ThemedText>
                <View style={styles.modalButtons}>
                  <Pressable
                    style={[styles.modalButton, { backgroundColor: theme.border }]}
                    onPress={handleCloseDeleteModal}
                  >
                    <ThemedText style={styles.modalButtonText}>Abbrechen</ThemedText>
                  </Pressable>
                  <Pressable
                    style={[styles.modalButton, { backgroundColor: theme.error }]}
                    onPress={() => setDeleteConfirmStep(2)}
                  >
                    <ThemedText style={[styles.modalButtonText, { color: "#fff" }]}>Weiter</ThemedText>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <ThemedText type="h3" style={styles.modalTitle}>
                  Endgültig löschen?
                </ThemedText>
                <ThemedText style={[styles.modalMessage, { color: theme.textSecondary }]}>
                  Dies kann NICHT rückgängig gemacht werden. Ernährungspläne, Termine, Körperanalysen und alle anderen Daten von {client.name} werden gelöscht.
                </ThemedText>
                <View style={styles.modalButtons}>
                  <Pressable
                    style={[styles.modalButton, { backgroundColor: theme.border }]}
                    onPress={handleCloseDeleteModal}
                  >
                    <ThemedText style={styles.modalButtonText}>Abbrechen</ThemedText>
                  </Pressable>
                  <Pressable
                    style={[styles.modalButton, { backgroundColor: theme.error }]}
                    onPress={handleConfirmDelete}
                    disabled={deleteMutation.isPending}
                  >
                    <ThemedText style={[styles.modalButtonText, { color: "#fff" }]}>
                      {deleteMutation.isPending ? "Wird gelöscht..." : "Endgültig löschen"}
                    </ThemedText>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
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
  header: {
    alignItems: "center",
    marginBottom: Spacing["2xl"],
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.md,
  },
  initials: {
    fontSize: 28,
    fontWeight: "700",
  },
  contactInfo: {
    marginTop: 4,
  },
  phoneLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  qrContainer: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    alignItems: "center",
    marginBottom: Spacing["2xl"],
  },
  qrTitle: {
    marginBottom: Spacing.md,
  },
  shareButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.full,
    gap: Spacing.sm,
  },
  shareButtonText: {
    color: "#fff",
    fontWeight: "600",
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  actionCard: {
    marginBottom: Spacing.md,
  },
  actionCardContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  actionInfo: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.xl,
  },
  modalContent: {
    width: "100%",
    maxWidth: 340,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    alignItems: "center",
  },
  modalHeader: {
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    textAlign: "center",
    marginBottom: Spacing.sm,
  },
  modalMessage: {
    textAlign: "center",
    marginBottom: Spacing.xl,
    lineHeight: 22,
  },
  modalButtons: {
    flexDirection: "row",
    gap: Spacing.md,
    width: "100%",
  },
  modalButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: "center",
  },
  modalButtonText: {
    fontWeight: "600",
  },
});
