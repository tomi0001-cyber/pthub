import React from "react";
import { View, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";

interface AppointmentCardProps {
  title: string;
  date: string;
  time: string;
  location?: string;
  isNext?: boolean;
}

export function AppointmentCard({
  title,
  date,
  time,
  location,
  isNext,
}: AppointmentCardProps) {
  const { theme, isDark } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isNext ? theme.primary : theme.backgroundDefault,
        },
        isDark ? null : Shadows.card,
      ]}
    >
      {isNext ? (
        <View style={styles.nextBadge}>
          <ThemedText style={styles.nextBadgeText}>Nächster Termin</ThemedText>
        </View>
      ) : null}

      <View style={styles.content}>
        <View style={styles.dateContainer}>
          <ThemedText
            style={[
              styles.dateDay,
              { color: isNext ? "#fff" : theme.text },
            ]}
          >
            {date.split(" ")[0]}
          </ThemedText>
          <ThemedText
            style={[
              styles.dateMonth,
              { color: isNext ? "rgba(255,255,255,0.8)" : theme.textSecondary },
            ]}
          >
            {date.split(" ").slice(1).join(" ")}
          </ThemedText>
        </View>

        <View style={styles.divider} />

        <View style={styles.details}>
          <ThemedText
            style={[
              styles.title,
              { color: isNext ? "#fff" : theme.text },
            ]}
          >
            {title}
          </ThemedText>

          <View style={styles.infoRow}>
            <Feather
              name="clock"
              size={14}
              color={isNext ? "rgba(255,255,255,0.8)" : theme.textSecondary}
            />
            <ThemedText
              style={[
                styles.infoText,
                { color: isNext ? "rgba(255,255,255,0.9)" : theme.textSecondary },
              ]}
            >
              {time}
            </ThemedText>
          </View>

          {location ? (
            <View style={styles.infoRow}>
              <Feather
                name="map-pin"
                size={14}
                color={isNext ? "rgba(255,255,255,0.8)" : theme.textSecondary}
              />
              <ThemedText
                style={[
                  styles.infoText,
                  { color: isNext ? "rgba(255,255,255,0.9)" : theme.textSecondary },
                ]}
              >
                {location}
              </ThemedText>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
    overflow: "hidden",
  },
  nextBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    alignSelf: "flex-start",
    marginLeft: Spacing.lg,
    marginTop: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  nextBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "600",
  },
  content: {
    flexDirection: "row",
    padding: Spacing.lg,
  },
  dateContainer: {
    alignItems: "center",
    justifyContent: "center",
    width: 50,
  },
  dateDay: {
    fontSize: 24,
    fontWeight: "700",
  },
  dateMonth: {
    fontSize: 12,
    textTransform: "uppercase",
  },
  divider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.15)",
    marginHorizontal: Spacing.lg,
  },
  details: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: Spacing.sm,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  infoText: {
    fontSize: 13,
    marginLeft: 6,
  },
});
