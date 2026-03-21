import React from "react";
import { View, StyleSheet, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useQuery } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Card } from "@/components/Card";
import { ProgressRing } from "@/components/ProgressRing";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { Spacing, BorderRadius } from "@/constants/theme";
import type { TrainerStackParamList } from "@/navigation/TrainerStackNavigator";

type Props = NativeStackScreenProps<TrainerStackParamList, "TrainerNotifications">;

interface AppointmentWithAdherence {
  id: string;
  clientId: string;
  clientName: string;
  title: string;
  startTime: string;
  location?: string;
  adherence: {
    daysTracked: number;
    totalDays: number;
    avgCalories: number;
    avgProtein: number;
  };
}

interface NotificationsData {
  tomorrowAppointments: AppointmentWithAdherence[];
  allUpcoming: AppointmentWithAdherence[];
  todayDate: string;
  tomorrowDate: string;
}

export default function TrainerNotificationsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme } = useTheme();
  const { trainerData } = useAuth();

  const { data, isLoading } = useQuery<NotificationsData>({
    queryKey: ["/api/trainers", trainerData?.id, "notifications"],
    enabled: !!trainerData?.id,
  });

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("de-DE", { 
      weekday: "short", 
      day: "numeric", 
      month: "short" 
    });
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString("de-DE", { 
      hour: "2-digit", 
      minute: "2-digit" 
    });
  };

  const renderAppointmentCard = (apt: AppointmentWithAdherence, showDate = false) => {
    const adherencePercent = apt.adherence.totalDays > 0 
      ? Math.round((apt.adherence.daysTracked / apt.adherence.totalDays) * 100) 
      : 0;

    return (
      <Card 
        key={apt.id} 
        style={styles.appointmentCard}
        onPress={() => navigation.navigate("ClientDetail", { clientId: apt.clientId })}
      >
        <View style={styles.appointmentHeader}>
          <View style={styles.appointmentInfo}>
            <ThemedText type="h4">{apt.clientName}</ThemedText>
            <ThemedText style={[styles.appointmentTitle, { color: theme.textSecondary }]}>
              {apt.title}
            </ThemedText>
            <View style={styles.appointmentMeta}>
              <View style={styles.metaItem}>
                <Feather name="clock" size={14} color={theme.textSecondary} />
                <ThemedText style={[styles.metaText, { color: theme.textSecondary }]}>
                  {showDate ? `${formatDate(apt.startTime)} - ` : ""}{formatTime(apt.startTime)}
                </ThemedText>
              </View>
              {apt.location ? (
                <View style={styles.metaItem}>
                  <Feather name="map-pin" size={14} color={theme.textSecondary} />
                  <ThemedText style={[styles.metaText, { color: theme.textSecondary }]}>
                    {apt.location}
                  </ThemedText>
                </View>
              ) : null}
            </View>
          </View>
          <View style={styles.adherenceRing}>
            <ProgressRing
              progress={adherencePercent}
              size={60}
              strokeWidth={6}
              color={adherencePercent >= 70 ? theme.success : adherencePercent >= 40 ? theme.warning : theme.error}
            />
          </View>
        </View>
        
        <View style={[styles.adherenceDetails, { backgroundColor: theme.backgroundDefault }]}>
          <View style={styles.adherenceItem}>
            <ThemedText style={[styles.adherenceLabel, { color: theme.textSecondary }]}>
              Tage getrackt
            </ThemedText>
            <ThemedText style={styles.adherenceValue}>
              {apt.adherence.daysTracked}/{apt.adherence.totalDays}
            </ThemedText>
          </View>
          <View style={styles.adherenceItem}>
            <ThemedText style={[styles.adherenceLabel, { color: theme.textSecondary }]}>
              Kalorien
            </ThemedText>
            <ThemedText style={styles.adherenceValue}>
              {apt.adherence.avgCalories} kcal
            </ThemedText>
          </View>
          <View style={styles.adherenceItem}>
            <ThemedText style={[styles.adherenceLabel, { color: theme.textSecondary }]}>
              Protein
            </ThemedText>
            <ThemedText style={styles.adherenceValue}>
              {apt.adherence.avgProtein}g
            </ThemedText>
          </View>
        </View>
      </Card>
    );
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerHeight + Spacing.md, paddingBottom: insets.bottom + Spacing.xl }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <View style={styles.loading}>
            <ThemedText>Laden...</ThemedText>
          </View>
        ) : (
          <>
            {data?.tomorrowAppointments && data.tomorrowAppointments.length > 0 ? (
              <View style={styles.section}>
                <View style={[styles.sectionHeader, { backgroundColor: theme.primary + "20" }]}>
                  <Feather name="bell" size={20} color={theme.primary} />
                  <ThemedText type="h4" style={[styles.sectionTitle, { color: theme.primary }]}>
                    Morgen ({formatDate(data.tomorrowDate)})
                  </ThemedText>
                </View>
                {data.tomorrowAppointments.map(apt => renderAppointmentCard(apt))}
              </View>
            ) : (
              <Card style={styles.emptyCard}>
                <Feather name="check-circle" size={40} color={theme.textSecondary} />
                <ThemedText style={[styles.emptyText, { color: theme.textSecondary }]}>
                  Keine Termine morgen
                </ThemedText>
              </Card>
            )}

            {data?.allUpcoming && data.allUpcoming.length > 0 ? (
              <View style={styles.section}>
                <ThemedText type="h4" style={styles.upcomingTitle}>
                  Kommende Termine
                </ThemedText>
                {data.allUpcoming.map(apt => renderAppointmentCard(apt, true))}
              </View>
            ) : (
              <Card style={styles.emptyCard}>
                <Feather name="calendar" size={40} color={theme.textSecondary} />
                <ThemedText style={[styles.emptyText, { color: theme.textSecondary }]}>
                  Keine anstehenden Termine
                </ThemedText>
              </Card>
            )}
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: Spacing.lg,
  },
  loading: {
    alignItems: "center",
    padding: Spacing.xl,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontWeight: "600",
  },
  upcomingTitle: {
    marginBottom: Spacing.md,
  },
  appointmentCard: {
    marginBottom: Spacing.md,
    padding: Spacing.lg,
  },
  appointmentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  appointmentInfo: {
    flex: 1,
    marginRight: Spacing.md,
  },
  appointmentTitle: {
    fontSize: 14,
    marginTop: 2,
  },
  appointmentMeta: {
    marginTop: Spacing.sm,
    gap: Spacing.xs,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  metaText: {
    fontSize: 13,
  },
  adherenceRing: {
    alignItems: "center",
    justifyContent: "center",
  },
  adherenceDetails: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  adherenceItem: {
    alignItems: "center",
  },
  adherenceLabel: {
    fontSize: 11,
    marginBottom: 2,
  },
  adherenceValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  emptyCard: {
    alignItems: "center",
    padding: Spacing.xl,
    marginBottom: Spacing.lg,
  },
  emptyText: {
    marginTop: Spacing.md,
    textAlign: "center",
  },
});
