import React from "react";
import { View, StyleSheet, ScrollView, RefreshControl } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useHeaderHeight } from "@react-navigation/elements";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { Card } from "@/components/Card";
import { LoadingScreen } from "@/components/LoadingScreen";
import { EmptyState } from "@/components/EmptyState";
import { ProgressRing } from "@/components/ProgressRing";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { Spacing, BorderRadius } from "@/constants/theme";
import type { ClientTrainingPlan } from "@shared/schema";

const emptyTrainingImage = require("../../../assets/images/empty-clients.png");

interface ClientPlanWithPlanDetails extends ClientTrainingPlan {
  planName: string;
  planDescription: string | null;
}

export default function TrainingScreen() {
  const { theme } = useTheme();
  const { clientData } = useAuth();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();

  const { data: clientPlans, isLoading, isRefetching, refetch } = useQuery<ClientPlanWithPlanDetails[]>({
    queryKey: ["/api/clients", clientData?.id, "training-plans"],
    enabled: !!clientData?.id,
  });

  if (isLoading) {
    return <LoadingScreen message="Lade Trainingspläne..." />;
  }

  const activePlans = (clientPlans || []).filter((cp) => cp.status === "active");
  const completedPlans = (clientPlans || []).filter((cp) => cp.status === "completed");
  const deactivatedPlans = (clientPlans || []).filter((cp) => cp.status === "deactivated");
  const historyPlans = [...completedPlans, ...deactivatedPlans];

  const formatDate = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={[
        styles.contentContainer,
        { paddingTop: headerHeight + Spacing.md, paddingBottom: tabBarHeight + Spacing.xl },
      ]}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.primary} />}
    >
      {activePlans.length === 0 && historyPlans.length === 0 ? (
        <EmptyState
          image={emptyTrainingImage}
          title="Kein Trainingsplan"
          message="Dein Trainer hat dir noch keinen Trainingsplan zugewiesen."
        />
      ) : (
        <>
          {activePlans.length > 0 ? (
            <View style={styles.section}>
              <ThemedText type="h3" style={styles.sectionTitle}>
                Aktive Pläne
              </ThemedText>
              {activePlans.map((plan) => {
                const usedSessions = plan.totalSessions - plan.remainingSessions;
                const progress = plan.totalSessions > 0 ? usedSessions / plan.totalSessions : 0;

                return (
                  <Card key={plan.id} style={styles.planCard}>
                    <View style={styles.planHeader}>
                      <View style={styles.planInfo}>
                        <ThemedText type="h4">{plan.planName}</ThemedText>
                        {plan.planDescription ? (
                          <ThemedText style={[styles.planDescription, { color: theme.textSecondary }]}>
                            {plan.planDescription}
                          </ThemedText>
                        ) : null}
                      </View>
                      <ProgressRing
                        progress={progress}
                        size={60}
                        strokeWidth={6}
                        backgroundColor={theme.border}
                        color={theme.primary}
                      />
                    </View>

                    <View style={styles.statsRow}>
                      <View style={styles.statBox}>
                        <ThemedText style={[styles.statValue, { color: theme.primary }]}>
                          {plan.remainingSessions}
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
                        <ThemedText style={styles.statValue}>{plan.totalSessions}</ThemedText>
                        <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>
                          Gesamt
                        </ThemedText>
                      </View>
                    </View>

                    <View style={[styles.dateInfo, { borderTopColor: theme.border }]}>
                      <View style={styles.dateItem}>
                        <Feather name="calendar" size={14} color={theme.textSecondary} />
                        <ThemedText style={{ color: theme.textSecondary }}>
                          Start: {formatDate(plan.assignedAt)}
                        </ThemedText>
                      </View>
                    </View>
                  </Card>
                );
              })}
            </View>
          ) : null}

          {historyPlans.length > 0 ? (
            <View style={styles.section}>
              <ThemedText type="h3" style={styles.sectionTitle}>
                Historie
              </ThemedText>
              {historyPlans.map((plan) => {
                const usedSessions = plan.totalSessions - plan.remainingSessions;
                const isCompleted = plan.status === "completed";

                return (
                  <Card key={plan.id} style={{ ...styles.planCard, opacity: 0.7 }}>
                    <View style={styles.planHeader}>
                      <View style={styles.planInfo}>
                        <ThemedText type="h4">{plan.planName}</ThemedText>
                        <View style={[styles.completedBadge, { 
                          backgroundColor: isCompleted ? theme.success + "20" : theme.error + "20" 
                        }]}>
                          <Feather 
                            name={isCompleted ? "check-circle" : "x-circle"} 
                            size={12} 
                            color={isCompleted ? theme.success : theme.error} 
                          />
                          <ThemedText style={{ 
                            color: isCompleted ? theme.success : theme.error, 
                            fontSize: 12 
                          }}>
                            {isCompleted ? "Abgeschlossen" : "Deaktiviert"}
                          </ThemedText>
                        </View>
                      </View>
                    </View>

                    <View style={styles.statsRow}>
                      <View style={styles.statBox}>
                        <ThemedText style={styles.statValue}>{usedSessions}</ThemedText>
                        <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>
                          Absolviert
                        </ThemedText>
                      </View>
                      <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
                      <View style={styles.statBox}>
                        <ThemedText style={styles.statValue}>{plan.totalSessions}</ThemedText>
                        <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>
                          Gesamt
                        </ThemedText>
                      </View>
                    </View>

                    <View style={[styles.dateInfo, { borderTopColor: theme.border }]}>
                      <View style={styles.dateItem}>
                        <Feather name="calendar" size={14} color={theme.textSecondary} />
                        <ThemedText style={{ color: theme.textSecondary }}>
                          {formatDate(plan.assignedAt)}
                        </ThemedText>
                      </View>
                      {plan.deactivatedAt ? (
                        <View style={styles.dateItem}>
                          <Feather name="calendar" size={14} color={theme.textSecondary} />
                          <ThemedText style={{ color: theme.textSecondary }}>
                            Bis: {formatDate(plan.deactivatedAt)}
                          </ThemedText>
                        </View>
                      ) : null}
                    </View>
                  </Card>
                );
              })}
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: Spacing.md,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  planCard: {
    padding: Spacing.lg,
    marginBottom: Spacing.md,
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
    fontSize: 24,
    fontWeight: "700",
  },
  statLabel: {
    fontSize: 12,
    marginTop: Spacing.xs,
  },
  statDivider: {
    width: 1,
    height: 40,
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
  completedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
    alignSelf: "flex-start",
  },
});
