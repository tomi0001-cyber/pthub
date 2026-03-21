import React, { useState } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  Pressable,
  Modal,
  TextInput,
  RefreshControl,
  Alert,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Button } from "@/components/Button";
import { LoadingScreen } from "@/components/LoadingScreen";
import { EmptyState } from "@/components/EmptyState";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { apiRequest } from "@/lib/query-client";
import type { TrainerTrainingStackParamList } from "@/navigation/TrainerTrainingStackNavigator";

const emptyPlansImage = require("../../../assets/images/empty-clients.png");

interface TrainingPlan {
  id: string;
  trainerId: string;
  name: string;
  description: string | null;
  totalSessions: number;
  price: number | null;
  isActive: boolean;
  createdAt: string;
}

type NavigationProp = NativeStackNavigationProp<TrainerTrainingStackParamList>;

export default function TrainingPlansScreen() {
  const navigation = useNavigation<NavigationProp>();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme, isDark } = useTheme();
  const { trainerData } = useAuth();
  const queryClient = useQueryClient();

  const [showModal, setShowModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState<TrainingPlan | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [totalSessions, setTotalSessions] = useState("");
  const [price, setPrice] = useState("");

  const { data: plans, isLoading, refetch, isRefetching } = useQuery<TrainingPlan[]>({
    queryKey: ["/api/trainers", trainerData?.id, "training-plans"],
    enabled: !!trainerData?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; totalSessions: number; price: number | null }) => {
      return apiRequest("POST", `/api/trainers/${trainerData?.id}/training-plans`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trainers", trainerData?.id, "training-plans"] });
      closeModal();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<TrainingPlan> }) => {
      return apiRequest("PUT", `/api/training-plans/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trainers", trainerData?.id, "training-plans"] });
      closeModal();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/training-plans/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trainers", trainerData?.id, "training-plans"] });
    },
  });

  const closeModal = () => {
    setShowModal(false);
    setEditingPlan(null);
    setName("");
    setDescription("");
    setTotalSessions("");
    setPrice("");
  };

  const openCreateModal = () => {
    setEditingPlan(null);
    setName("");
    setDescription("");
    setTotalSessions("");
    setPrice("");
    setShowModal(true);
  };

  const openEditModal = (plan: TrainingPlan) => {
    setEditingPlan(plan);
    setName(plan.name);
    setDescription(plan.description || "");
    setTotalSessions(plan.totalSessions.toString());
    setPrice(plan.price ? plan.price.toString() : "");
    setShowModal(true);
  };

  const handleSave = () => {
    if (!name.trim() || !totalSessions.trim()) {
      return;
    }

    const sessions = parseInt(totalSessions);
    if (isNaN(sessions) || sessions <= 0) {
      return;
    }

    const priceValue = price.trim() ? parseFloat(price.replace(",", ".")) : null;

    if (editingPlan) {
      updateMutation.mutate({
        id: editingPlan.id,
        data: {
          name: name.trim(),
          description: description.trim() || null,
          totalSessions: sessions,
          price: priceValue,
        },
      });
    } else {
      createMutation.mutate({
        name: name.trim(),
        description: description.trim(),
        totalSessions: sessions,
        price: priceValue,
      });
    }
  };

  const handleDelete = (plan: TrainingPlan) => {
    if (Platform.OS === "web") {
      if (confirm(`"${plan.name}" wirklich löschen?`)) {
        deleteMutation.mutate(plan.id);
      }
    } else {
      Alert.alert("Plan löschen", `"${plan.name}" wirklich löschen?`, [
        { text: "Abbrechen", style: "cancel" },
        { text: "Löschen", style: "destructive", onPress: () => deleteMutation.mutate(plan.id) },
      ]);
    }
  };

  if (isLoading) {
    return <LoadingScreen message="Lade Trainingspläne..." />;
  }

  const renderPlanCard = ({ item }: { item: TrainingPlan }) => (
    <View
      style={[
        styles.planCard,
        { backgroundColor: theme.cardBg || theme.backgroundDefault },
        isDark ? null : Shadows.card,
      ]}
    >
      <View style={styles.planHeader}>
        <View style={styles.planInfo}>
          <ThemedText type="h4" style={styles.planName}>
            {item.name}
          </ThemedText>
          {item.description ? (
            <ThemedText style={[styles.planDescription, { color: theme.textSecondary }]} numberOfLines={2}>
              {item.description}
            </ThemedText>
          ) : null}
        </View>
        <View style={styles.headerActions}>
          <Pressable
            style={[styles.iconButton, { backgroundColor: theme.primary + "15" }]}
            onPress={() => openEditModal(item)}
          >
            <Feather name="edit-2" size={16} color={theme.primary} />
          </Pressable>
          <Pressable
            style={[styles.iconButton, { backgroundColor: theme.error + "15" }]}
            onPress={() => handleDelete(item)}
          >
            <Feather name="trash-2" size={16} color={theme.error} />
          </Pressable>
        </View>
      </View>

      <View style={styles.planStats}>
        <View style={styles.statItem}>
          <Feather name="activity" size={16} color={theme.primary} />
          <ThemedText style={styles.statValue}>{item.totalSessions}</ThemedText>
          <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>Einheiten</ThemedText>
        </View>
        {item.price ? (
          <View style={styles.statItem}>
            <Feather name="tag" size={16} color={theme.success} />
            <ThemedText style={styles.statValue}>{item.price.toFixed(0)}€</ThemedText>
            <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>Preis</ThemedText>
          </View>
        ) : null}
      </View>

      <Pressable
        style={[styles.manageButton, { backgroundColor: theme.primary }]}
        onPress={() => navigation.navigate("AssignPlan", { planId: item.id })}
      >
        <Feather name="users" size={16} color="#fff" />
        <ThemedText style={styles.manageButtonText}>Kunden verwalten</ThemedText>
      </Pressable>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <FlatList
        data={[...(plans || [])].sort((a, b) => {
          const priceA = a.price ?? 0;
          const priceB = b.price ?? 0;
          return priceB - priceA;
        })}
        keyExtractor={(item) => item.id}
        renderItem={renderPlanCard}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: headerHeight + Spacing.md, paddingBottom: tabBarHeight + Spacing["3xl"] + 70 },
        ]}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.primary} />}
        ListEmptyComponent={
          <EmptyState
            image={emptyPlansImage}
            title="Keine Trainingspläne"
            message="Erstelle deinen ersten Trainingsplan, um ihn Kunden zuzuweisen."
            actionLabel="Plan erstellen"
            onAction={openCreateModal}
          />
        }
      />

      <Pressable
        style={[styles.fab, { backgroundColor: theme.primary, bottom: tabBarHeight + Spacing.xl }]}
        onPress={openCreateModal}
      >
        <Feather name="plus" size={24} color="#FFFFFF" />
      </Pressable>

      <Modal visible={showModal} transparent animationType="fade" onRequestClose={closeModal}>
        <Pressable style={styles.modalOverlay} onPress={closeModal}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalContainer}>
            <Pressable
              style={[styles.modalContent, { backgroundColor: theme.cardBg || theme.backgroundDefault }]}
              onPress={(e) => e.stopPropagation()}
            >
              <ScrollView showsVerticalScrollIndicator={false}>
                <ThemedText type="h3" style={styles.modalTitle}>
                  {editingPlan ? "Plan bearbeiten" : "Neuer Trainingsplan"}
                </ThemedText>

                <View style={styles.inputGroup}>
                  <ThemedText style={[styles.inputLabel, { color: theme.textSecondary }]}>Name *</ThemedText>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundSecondary,
                        color: theme.text,
                        borderColor: theme.border,
                      },
                    ]}
                    value={name}
                    onChangeText={setName}
                    placeholder="z.B. 10er Karte Personal Training"
                    placeholderTextColor={theme.textSecondary}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <ThemedText style={[styles.inputLabel, { color: theme.textSecondary }]}>Anzahl Einheiten *</ThemedText>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundSecondary,
                        color: theme.text,
                        borderColor: theme.border,
                      },
                    ]}
                    value={totalSessions}
                    onChangeText={setTotalSessions}
                    placeholder="10"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="number-pad"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <ThemedText style={[styles.inputLabel, { color: theme.textSecondary }]}>Preis (€)</ThemedText>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundSecondary,
                        color: theme.text,
                        borderColor: theme.border,
                      },
                    ]}
                    value={price}
                    onChangeText={setPrice}
                    placeholder="Optional"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="decimal-pad"
                  />
                </View>

                <View style={styles.modalActions}>
                  <Pressable
                    style={[styles.cancelButton, { borderColor: theme.border }]}
                    onPress={closeModal}
                  >
                    <ThemedText style={{ color: theme.text }}>Abbrechen</ThemedText>
                  </Pressable>
                  <Button
                    onPress={handleSave}
                    disabled={!name.trim() || !totalSessions.trim() || createMutation.isPending || updateMutation.isPending}
                    style={styles.modalButton}
                  >
                    {editingPlan ? "Speichern" : "Erstellen"}
                  </Button>
                </View>
              </ScrollView>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  planCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
  },
  planHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing.md,
  },
  planInfo: {
    flex: 1,
    marginRight: Spacing.md,
  },
  planName: {
    marginBottom: Spacing.xs,
  },
  planDescription: {
    fontSize: 14,
  },
  headerActions: {
    flexDirection: "row",
    gap: Spacing.xs,
  },
  iconButton: {
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  planStats: {
    flexDirection: "row",
    gap: Spacing.xl,
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  statValue: {
    fontWeight: "600",
    fontSize: 16,
  },
  statLabel: {
    fontSize: 14,
  },
  manageButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  manageButtonText: {
    color: "#fff",
    fontWeight: "600",
  },
  fab: {
    position: "absolute",
    right: Spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.lg,
  },
  modalContainer: {
    width: "100%",
    maxWidth: 400,
  },
  modalContent: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
  },
  modalTitle: {
    marginBottom: Spacing.xl,
    textAlign: "center",
  },
  inputGroup: {
    marginBottom: Spacing.lg,
  },
  inputLabel: {
    fontSize: 14,
    marginBottom: Spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: 16,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  modalActions: {
    flexDirection: "row",
    gap: Spacing.md,
    marginTop: Spacing.md,
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  modalButton: {
    flex: 1,
  },
});
