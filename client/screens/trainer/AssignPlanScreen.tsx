import React, { useState } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  Pressable,
  RefreshControl,
  Modal,
  TextInput,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/query-client";
import { Spacing, BorderRadius } from "@/constants/theme";
import type { TrainerTrainingStackParamList } from "@/navigation/TrainerTrainingStackNavigator";
import type { TrainingPlan, Client, ClientTrainingPlan } from "@shared/schema";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";

type Props = NativeStackScreenProps<TrainerTrainingStackParamList, "AssignPlan">;

export default function AssignPlanScreen({ route }: Props) {
  const { planId } = route.params;
  const { theme } = useTheme();
  const { trainerData } = useAuth();
  const queryClient = useQueryClient();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const insets = useSafeAreaInsets();

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [endDate, setEndDate] = useState("");

  const { data: plan } = useQuery<TrainingPlan>({
    queryKey: ["/api/training-plans", planId],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/trainers", trainerData?.id, "clients"],
    enabled: !!trainerData?.id,
  });

  const { data: assignments, isRefetching, refetch } = useQuery<(ClientTrainingPlan & { client: Client })[]>({
    queryKey: ["/api/training-plans", planId, "assignments"],
  });

  const assignMutation = useMutation({
    mutationFn: async (data: { clientId: string; startDate: string; endDate?: string }) => {
      return apiRequest("POST", `/api/training-plans/${planId}/assign`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/training-plans", planId, "assignments"] });
      closeAssignModal();
    },
  });

  const deductSessionMutation = useMutation({
    mutationFn: async (clientPlanId: string) => {
      return apiRequest("POST", `/api/client-training-plans/${clientPlanId}/deduct-session`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/training-plans", planId, "assignments"] });
    },
  });

  const unassignMutation = useMutation({
    mutationFn: async (clientPlanId: string) => {
      return apiRequest("DELETE", `/api/client-training-plans/${clientPlanId}`, undefined);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/training-plans", planId, "assignments"] });
    },
  });

  const openAssignModal = () => {
    setSelectedClientId(null);
    setStartDate(new Date().toISOString().split("T")[0]);
    setEndDate("");
    setShowAssignModal(true);
  };

  const closeAssignModal = () => {
    setShowAssignModal(false);
  };

  const handleAssign = () => {
    if (!selectedClientId) return;
    assignMutation.mutate({
      clientId: selectedClientId,
      startDate,
      endDate: endDate || undefined,
    });
  };

  const availableClients = clients || [];

  const renderAssignment = ({ item }: { item: ClientTrainingPlan & { client: Client } }) => (
    <Card style={styles.assignmentCard}>
      <View style={styles.assignmentHeader}>
        <View style={styles.clientInfo}>
          <ThemedText type="h4">{item.client.name}</ThemedText>
          <ThemedText style={{ color: theme.textSecondary }}>
            {item.remainingSessions} / {item.totalSessions} Einheiten übrig
          </ThemedText>
        </View>
        <View style={[styles.statusBadge, { 
          backgroundColor: item.status === "active" ? theme.success + "20" : 
            item.status === "completed" ? theme.primary + "20" : theme.error + "20" 
        }]}>
          <ThemedText style={{ 
            color: item.status === "active" ? theme.success : 
              item.status === "completed" ? theme.primary : theme.error, 
            fontSize: 12 
          }}>
            {item.status === "active" ? "Aktiv" : item.status === "completed" ? "Abgeschlossen" : "Deaktiviert"}
          </ThemedText>
        </View>
      </View>

      <View style={styles.progressContainer}>
        <View style={[styles.progressBar, { backgroundColor: theme.border }]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: theme.primary,
                width: `${((item.totalSessions - item.remainingSessions) / item.totalSessions) * 100}%`,
              },
            ]}
          />
        </View>
        <ThemedText style={[styles.progressText, { color: theme.textSecondary }]}>
          {item.totalSessions - item.remainingSessions} absolviert
        </ThemedText>
      </View>

      <View style={styles.assignmentActions}>
        <Button
          onPress={() => deductSessionMutation.mutate(item.id)}
          disabled={item.remainingSessions <= 0 || deductSessionMutation.isPending}
          style={styles.actionButton}
        >
          Einheit abziehen
        </Button>
        <Pressable
          style={[styles.removeButton, { backgroundColor: theme.error + "20" }]}
          onPress={() => unassignMutation.mutate(item.id)}
        >
          <Feather name="trash-2" size={16} color={theme.error} />
        </Pressable>
      </View>
    </Card>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <FlatList
        data={assignments || []}
        keyExtractor={(item) => item.id}
        renderItem={renderAssignment}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: headerHeight + Spacing.md, paddingBottom: tabBarHeight + Spacing["3xl"] + 70 },
        ]}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.primary} />}
        ListHeaderComponent={
          <Card style={styles.planCard}>
            <ThemedText type="h3">{plan?.name}</ThemedText>
            {plan?.description ? (
              <ThemedText style={[styles.planDescription, { color: theme.textSecondary }]}>
                {plan.description}
              </ThemedText>
            ) : null}
            <View style={styles.planStats}>
              <View style={styles.statItem}>
                <Feather name="hash" size={16} color={theme.primary} />
                <ThemedText style={styles.statValue}>{plan?.totalSessions}</ThemedText>
                <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>Einheiten</ThemedText>
              </View>
              {plan?.price ? (
                <View style={styles.statItem}>
                  <Feather name="dollar-sign" size={16} color={theme.success} />
                  <ThemedText style={styles.statValue}>{plan.price}€</ThemedText>
                </View>
              ) : null}
            </View>
          </Card>
        }
        ListEmptyComponent={
          <Card style={styles.emptyCard}>
            <Feather name="users" size={48} color={theme.textSecondary} style={{ marginBottom: Spacing.md }} />
            <ThemedText type="h4" style={{ textAlign: "center", marginBottom: Spacing.sm }}>
              Noch keine Kunden zugewiesen
            </ThemedText>
            <ThemedText style={{ color: theme.textSecondary, textAlign: "center" }}>
              Weise diesen Plan deinen Kunden zu.
            </ThemedText>
          </Card>
        }
      />

      <Pressable
        style={[styles.fab, { backgroundColor: theme.primary, bottom: tabBarHeight + Spacing.xl }]}
        onPress={openAssignModal}
      >
        <Feather name="user-plus" size={24} color="#fff" />
      </Pressable>

      <Modal
        visible={showAssignModal}
        animationType="slide"
        transparent
        onRequestClose={closeAssignModal}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAwareScrollViewCompat>
            <View style={[styles.modalContent, { backgroundColor: theme.backgroundDefault }]}>
              <ThemedText type="h3" style={styles.modalTitle}>
                Plan zuweisen
              </ThemedText>

              <View style={styles.inputGroup}>
                <ThemedText style={[styles.inputLabel, { color: theme.textSecondary }]}>Kunde auswählen *</ThemedText>
                {availableClients.length > 0 ? (
                  <View style={styles.clientList}>
                    {availableClients.map((client) => (
                      <Pressable
                        key={client.id}
                        style={[
                          styles.clientOption,
                          {
                            backgroundColor: selectedClientId === client.id ? theme.primary : theme.backgroundSecondary,
                            borderColor: selectedClientId === client.id ? theme.primary : theme.border,
                          },
                        ]}
                        onPress={() => setSelectedClientId(client.id)}
                      >
                        <ThemedText style={{ color: selectedClientId === client.id ? "#fff" : theme.text }}>
                          {client.name}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                ) : (
                  <ThemedText style={{ color: theme.textSecondary }}>
                    Keine Kunden vorhanden.
                  </ThemedText>
                )}
              </View>

              <View style={styles.inputGroup}>
                <ThemedText style={[styles.inputLabel, { color: theme.textSecondary }]}>Startdatum</ThemedText>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: theme.backgroundSecondary, color: theme.text, borderColor: theme.border },
                  ]}
                  value={startDate}
                  onChangeText={setStartDate}
                  placeholder="JJJJ-MM-TT"
                  placeholderTextColor={theme.textSecondary}
                />
              </View>

              <View style={styles.inputGroup}>
                <ThemedText style={[styles.inputLabel, { color: theme.textSecondary }]}>Enddatum (optional)</ThemedText>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: theme.backgroundSecondary, color: theme.text, borderColor: theme.border },
                  ]}
                  value={endDate}
                  onChangeText={setEndDate}
                  placeholder="JJJJ-MM-TT"
                  placeholderTextColor={theme.textSecondary}
                />
              </View>

              <View style={styles.modalActions}>
                <Pressable style={[styles.cancelButton, { borderColor: theme.border }]} onPress={closeAssignModal}>
                  <ThemedText style={{ color: theme.text }}>Abbrechen</ThemedText>
                </Pressable>
                <Button
                  onPress={handleAssign}
                  disabled={!selectedClientId || assignMutation.isPending}
                  style={styles.modalButton}
                >
                  Zuweisen
                </Button>
              </View>
            </View>
          </KeyboardAwareScrollViewCompat>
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
  planCard: {
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  planDescription: {
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
  },
  planStats: {
    flexDirection: "row",
    gap: Spacing.xl,
    marginTop: Spacing.md,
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
  assignmentCard: {
    padding: Spacing.lg,
  },
  assignmentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing.md,
  },
  clientInfo: {
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  progressContainer: {
    marginBottom: Spacing.md,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
    marginBottom: Spacing.xs,
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
  },
  assignmentActions: {
    flexDirection: "row",
    gap: Spacing.sm,
    alignItems: "center",
  },
  actionButton: {
    flex: 1,
  },
  removeButton: {
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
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
    maxHeight: "90%",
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
  clientList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  clientOption: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: 16,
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
