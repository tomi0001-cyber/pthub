import React, { useState } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  Pressable,
  RefreshControl,
  Modal,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute, RouteProp } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { LoadingScreen } from "@/components/LoadingScreen";
import { ProgressRing } from "@/components/ProgressRing";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/query-client";
import { Spacing, BorderRadius } from "@/constants/theme";
import type { TrainingPlan, ClientTrainingPlan, Client } from "@shared/schema";

type ParamList = {
  ClientPackages: { clientId: string };
};

interface ClientPlanWithDetails extends ClientTrainingPlan {
  planName: string;
  planDescription: string | null;
}

export default function ClientPackagesScreen() {
  const { theme } = useTheme();
  const { trainerData } = useAuth();
  const queryClient = useQueryClient();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const insets = useSafeAreaInsets();
  const route = useRoute<RouteProp<ParamList, "ClientPackages">>();
  const { clientId } = route.params;

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  const { data: client } = useQuery<Client>({
    queryKey: ["/api/clients", clientId],
  });

  const { data: clientPlans, isLoading, isRefetching, refetch } = useQuery<ClientPlanWithDetails[]>({
    queryKey: ["/api/clients", clientId, "training-plans"],
    enabled: !!clientId,
  });

  const { data: availablePlans } = useQuery<TrainingPlan[]>({
    queryKey: ["/api/trainers", trainerData?.id, "training-plans"],
    enabled: !!trainerData?.id,
  });

  const assignMutation = useMutation({
    mutationFn: async (planId: string) => {
      return apiRequest("POST", `/api/training-plans/${planId}/assign`, { clientId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId, "training-plans"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trainers", trainerData?.id, "clients"] });
      closeAssignModal();
    },
  });

  const deductSessionMutation = useMutation({
    mutationFn: async (clientPlanId: string) => {
      return apiRequest("POST", `/api/client-training-plans/${clientPlanId}/deduct-session`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId, "training-plans"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trainers", trainerData?.id, "clients"] });
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: async (clientPlanId: string) => {
      return apiRequest("POST", `/api/client-training-plans/${clientPlanId}/deactivate`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId, "training-plans"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trainers", trainerData?.id, "clients"] });
    },
  });

  const openAssignModal = () => {
    setSelectedPlanId(null);
    setShowAssignModal(true);
  };

  const closeAssignModal = () => {
    setShowAssignModal(false);
  };

  const handleAssign = () => {
    if (!selectedPlanId) return;
    assignMutation.mutate(selectedPlanId);
  };

  const formatDate = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  const activePlans = (clientPlans || []).filter((p) => p.status === "active");
  const completedPlans = (clientPlans || []).filter((p) => p.status === "completed");
  const deactivatedPlans = (clientPlans || []).filter((p) => p.status === "deactivated");
  const historyPlans = [...completedPlans, ...deactivatedPlans];

  if (isLoading) {
    return <LoadingScreen message="Lade Pakete..." />;
  }

  const renderPlanCard = ({ item }: { item: ClientPlanWithDetails }) => {
    const usedSessions = item.totalSessions - item.remainingSessions;
    const progress = item.totalSessions > 0 ? usedSessions / item.totalSessions : 0;
    const isActive = item.status === "active";
    const isCompleted = item.status === "completed";

    return (
      <Card style={[styles.planCard, !isActive ? { opacity: 0.7 } : null]}>
        <View style={styles.planHeader}>
          <View style={styles.planInfo}>
            <ThemedText type="h4">{item.planName}</ThemedText>
            {item.planDescription ? (
              <ThemedText style={[styles.planDescription, { color: theme.textSecondary }]}>
                {item.planDescription}
              </ThemedText>
            ) : null}
            <View style={[styles.statusBadge, { 
              backgroundColor: isActive ? theme.success + "20" : 
                isCompleted ? theme.primary + "20" : theme.error + "20" 
            }]}>
              <Feather 
                name={isActive ? "check-circle" : isCompleted ? "award" : "x-circle"} 
                size={12} 
                color={isActive ? theme.success : isCompleted ? theme.primary : theme.error} 
              />
              <ThemedText style={{ 
                color: isActive ? theme.success : isCompleted ? theme.primary : theme.error, 
                fontSize: 12 
              }}>
                {isActive ? "Aktiv" : isCompleted ? "Abgeschlossen" : "Deaktiviert"}
              </ThemedText>
            </View>
          </View>
          {isActive ? (
            <ProgressRing
              progress={progress}
              size={50}
              strokeWidth={5}
              backgroundColor={theme.border}
              color={theme.primary}
            />
          ) : null}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <ThemedText style={[styles.statValue, { color: theme.primary }]}>
              {item.remainingSessions}
            </ThemedText>
            <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>
              Verbleibend
            </ThemedText>
          </View>
          <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
          <View style={styles.statBox}>
            <ThemedText style={[styles.statValue, { color: theme.success }]}>{usedSessions}</ThemedText>
            <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>
              Absolviert
            </ThemedText>
          </View>
          <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
          <View style={styles.statBox}>
            <ThemedText style={styles.statValue}>{item.totalSessions}</ThemedText>
            <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>
              Gesamt
            </ThemedText>
          </View>
        </View>

        <View style={[styles.dateInfo, { borderTopColor: theme.border }]}>
          <View style={styles.dateItem}>
            <Feather name="calendar" size={14} color={theme.textSecondary} />
            <ThemedText style={{ color: theme.textSecondary }}>
              Start: {formatDate(item.assignedAt)}
            </ThemedText>
          </View>
          {item.deactivatedAt ? (
            <View style={styles.dateItem}>
              <ThemedText style={{ color: theme.textSecondary }}>
                Ende: {formatDate(item.deactivatedAt)}
              </ThemedText>
            </View>
          ) : null}
        </View>

        {isActive ? (
          <View style={styles.actionRow}>
            <Button
              onPress={() => deductSessionMutation.mutate(item.id)}
              disabled={item.remainingSessions <= 0 || deductSessionMutation.isPending}
              style={styles.actionButton}
            >
              Einheit abziehen
            </Button>
            <Pressable
              style={[styles.deactivateButton, { borderColor: theme.error }]}
              onPress={() => deactivateMutation.mutate(item.id)}
            >
              <ThemedText style={{ color: theme.error, fontSize: 14 }}>Deaktivieren</ThemedText>
            </Pressable>
          </View>
        ) : null}
      </Card>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <FlatList
        data={[...activePlans, ...historyPlans]}
        keyExtractor={(item) => item.id}
        renderItem={renderPlanCard}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: headerHeight + Spacing.md, paddingBottom: tabBarHeight + Spacing["3xl"] + 70 },
        ]}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.primary} />}
        ListHeaderComponent={
          <View style={styles.headerSection}>
            <ThemedText type="h3">{client?.name}</ThemedText>
            <ThemedText style={{ color: theme.textSecondary }}>
              {activePlans.length} aktive{activePlans.length !== 1 ? "" : "s"} Paket{activePlans.length !== 1 ? "e" : ""} • {historyPlans.length} in der Historie
            </ThemedText>
          </View>
        }
        ListEmptyComponent={
          <Card style={styles.emptyCard}>
            <Feather name="package" size={48} color={theme.textSecondary} style={{ marginBottom: Spacing.md }} />
            <ThemedText type="h4" style={{ textAlign: "center", marginBottom: Spacing.sm }}>
              Keine Pakete zugewiesen
            </ThemedText>
            <ThemedText style={{ color: theme.textSecondary, textAlign: "center" }}>
              Weise diesem Kunden ein Trainingspaket zu.
            </ThemedText>
          </Card>
        }
      />

      <Pressable
        style={[styles.fab, { backgroundColor: theme.primary, bottom: tabBarHeight + Spacing.xl }]}
        onPress={openAssignModal}
      >
        <Feather name="plus" size={24} color="#fff" />
      </Pressable>

      <Modal
        visible={showAssignModal}
        animationType="slide"
        transparent
        onRequestClose={closeAssignModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.backgroundDefault }]}>
            <ThemedText type="h3" style={styles.modalTitle}>
              Paket zuweisen
            </ThemedText>

            <View style={styles.inputGroup}>
              <ThemedText style={[styles.inputLabel, { color: theme.textSecondary }]}>Paket auswählen</ThemedText>
              {(availablePlans || []).filter((p) => p.isActive).length > 0 ? (
                <View style={styles.planList}>
                  {(availablePlans || []).filter((p) => p.isActive).map((plan) => (
                    <Pressable
                      key={plan.id}
                      style={[
                        styles.planOption,
                        {
                          backgroundColor: selectedPlanId === plan.id ? theme.primary : theme.backgroundSecondary,
                          borderColor: selectedPlanId === plan.id ? theme.primary : theme.border,
                        },
                      ]}
                      onPress={() => setSelectedPlanId(plan.id)}
                    >
                      <ThemedText style={{ color: selectedPlanId === plan.id ? "#fff" : theme.text, fontWeight: "600" }}>
                        {plan.name}
                      </ThemedText>
                      <ThemedText style={{ color: selectedPlanId === plan.id ? "#fff" : theme.textSecondary, fontSize: 12 }}>
                        {plan.totalSessions} Einheiten
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <ThemedText style={{ color: theme.textSecondary }}>
                  Keine Paket-Vorlagen vorhanden. Erstelle zuerst Pakete im "Pakete" Tab.
                </ThemedText>
              )}
            </View>

            <View style={styles.modalActions}>
              <Pressable style={[styles.cancelButton, { borderColor: theme.border }]} onPress={closeAssignModal}>
                <ThemedText style={{ color: theme.text }}>Abbrechen</ThemedText>
              </Pressable>
              <Button
                onPress={handleAssign}
                disabled={!selectedPlanId || assignMutation.isPending}
                style={styles.modalButton}
              >
                Zuweisen
              </Button>
            </View>
          </View>
        </View>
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
  headerSection: {
    marginBottom: Spacing.md,
  },
  planCard: {
    padding: Spacing.lg,
    marginBottom: Spacing.sm,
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
  planDescription: {
    marginTop: Spacing.xs,
    fontSize: 14,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.sm,
    alignSelf: "flex-start",
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: Spacing.md,
  },
  statBox: {
    alignItems: "center",
    flex: 1,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
  },
  statLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 32,
  },
  dateInfo: {
    borderTopWidth: 1,
    paddingTop: Spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  dateItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  actionRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  actionButton: {
    flex: 1,
  },
  deactivateButton: {
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyCard: {
    padding: Spacing.xl,
    alignItems: "center",
  },
  fab: {
    position: "absolute",
    right: Spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.xl,
    maxHeight: "80%",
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
    marginBottom: Spacing.sm,
  },
  planList: {
    gap: Spacing.sm,
  },
  planOption: {
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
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
