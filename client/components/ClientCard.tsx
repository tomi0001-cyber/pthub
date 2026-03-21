import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { ProgressRing } from "@/components/ProgressRing";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";

interface ClientCardProps {
  name: string;
  nextAppointment?: string;
  activePlan?: {
    name: string;
    remainingSessions: number;
    totalSessions: number;
  } | null;
  onPress: () => void;
  onSelectPlan?: () => void;
}

export function ClientCard({
  name,
  nextAppointment,
  activePlan,
  onPress,
  onSelectPlan,
}: ClientCardProps) {
  const { theme, isDark } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.98, { damping: 15 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15 });
  };

  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
    >
      <Animated.View
        style={[
          styles.container,
          {
            backgroundColor: theme.backgroundDefault,
          },
          isDark ? null : Shadows.card,
          animatedStyle,
        ]}
      >
        <View style={styles.avatarContainer}>
          {activePlan ? (
            <ProgressRing
              progress={(activePlan.totalSessions - activePlan.remainingSessions) / activePlan.totalSessions}
              size={52}
              strokeWidth={3}
              backgroundColor={theme.border}
              color={theme.primary}
            />
          ) : null}
          <View style={[
            styles.avatar,
            { backgroundColor: theme.primary + "20" },
            activePlan && styles.avatarWithRing,
          ]}>
            <ThemedText style={[styles.initials, { color: theme.primary }]}>
              {initials}
            </ThemedText>
          </View>
        </View>

        <View style={styles.info}>
          <ThemedText type="h4" style={styles.name}>
            {name}
          </ThemedText>
          {nextAppointment ? (
            <View style={styles.appointmentRow}>
              <Feather
                name="calendar"
                size={14}
                color={theme.textSecondary}
                style={styles.appointmentIcon}
              />
              <ThemedText
                style={[styles.appointmentText, { color: theme.textSecondary }]}
              >
                {nextAppointment}
              </ThemedText>
            </View>
          ) : null}
        </View>

        {activePlan ? (
          <View style={styles.planContainer}>
            <ThemedText style={styles.planName} numberOfLines={1}>
              {activePlan.name}
            </ThemedText>
            <ThemedText style={[styles.planSessions, { color: theme.textSecondary }]}>
              {activePlan.remainingSessions}/{activePlan.totalSessions}
            </ThemedText>
          </View>
        ) : onSelectPlan ? (
          <Pressable
            style={[styles.selectPlanButton, { borderColor: theme.primary }]}
            onPress={(e) => {
              e.stopPropagation();
              onSelectPlan();
            }}
            hitSlop={8}
          >
            <ThemedText style={[styles.selectPlanText, { color: theme.primary }]}>
              Paket wählen
            </ThemedText>
          </Pressable>
        ) : null}

        <Feather name="chevron-right" size={20} color={theme.textSecondary} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  avatarContainer: {
    position: "relative",
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarWithRing: {
    position: "absolute",
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  initials: {
    fontSize: 18,
    fontWeight: "700",
  },
  info: {
    flex: 1,
  },
  name: {
    marginBottom: 2,
  },
  appointmentRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  appointmentIcon: {
    marginRight: 4,
  },
  appointmentText: {
    fontSize: 13,
  },
  adherenceContainer: {
    alignItems: "flex-end",
    marginRight: Spacing.sm,
  },
  adherenceValue: {
    fontSize: 16,
    fontWeight: "700",
  },
  adherenceLabel: {
    fontSize: 11,
  },
  planContainer: {
    alignItems: "flex-end",
    marginRight: Spacing.sm,
    maxWidth: 100,
  },
  planName: {
    fontSize: 13,
    fontWeight: "600",
  },
  planSessions: {
    fontSize: 12,
  },
  selectPlanButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginRight: Spacing.sm,
  },
  selectPlanText: {
    fontSize: 12,
    fontWeight: "600",
  },
});
