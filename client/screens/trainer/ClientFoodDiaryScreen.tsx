import React from "react";
import { View, StyleSheet, FlatList, RefreshControl, Pressable, Alert, Platform } from "react-native";
import { useHeaderHeight } from "@react-navigation/elements";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { EmptyState } from "@/components/EmptyState";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useTheme } from "@/hooks/useTheme";
import { getApiUrl } from "@/lib/query-client";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";
import type { TrainerStackParamList } from "@/navigation/TrainerStackNavigator";

const emptyDiaryImage = require("../../../assets/images/empty-meals.png");

type Props = NativeStackScreenProps<TrainerStackParamList, "ClientFoodDiary">;

interface FoodDiaryEntry {
  id: string;
  name: string;
  amount?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  date: string;
  mealType?: string;
}

export default function ClientFoodDiaryScreen({ route }: Props) {
  const { clientId } = route.params;
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();

  const { data: entries, isLoading, refetch, isRefetching } = useQuery<FoodDiaryEntry[]>({
    queryKey: ["/api/clients", clientId, "food-diary"],
  });

  const groupedByDate = React.useMemo(() => {
    if (!entries) return [];
    const groups: { [key: string]: FoodDiaryEntry[] } = {};
    entries.forEach((entry) => {
      if (!groups[entry.date]) {
        groups[entry.date] = [];
      }
      groups[entry.date].push(entry);
    });
    return Object.entries(groups).map(([date, items]) => ({
      date,
      entries: items,
      totals: {
        calories: items.reduce((sum, e) => sum + (e.calories || 0), 0),
        protein: items.reduce((sum, e) => sum + (e.protein || 0), 0),
        carbs: items.reduce((sum, e) => sum + (e.carbs || 0), 0),
        fat: items.reduce((sum, e) => sum + (e.fat || 0), 0),
      },
    }));
  }, [entries]);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (dateStr === today.toISOString().split("T")[0]) {
      return "Heute";
    }
    if (dateStr === yesterday.toISOString().split("T")[0]) {
      return "Gestern";
    }
    return date.toLocaleDateString("de-DE", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  };

  const renderDayGroup = ({ item }: { item: typeof groupedByDate[0] }) => (
    <View
      style={[
        styles.dayCard,
        { backgroundColor: theme.backgroundDefault },
        isDark ? null : Shadows.card,
      ]}
    >
      <View style={[styles.dayHeader, { borderBottomColor: theme.border }]}>
        <ThemedText style={styles.dayTitle}>{formatDate(item.date)}</ThemedText>
        <ThemedText style={[styles.daySubtitle, { color: theme.textSecondary }]}>
          {item.entries.length} {item.entries.length === 1 ? "Eintrag" : "Einträge"}
        </ThemedText>
      </View>

      <View style={[styles.daySummary, { borderBottomColor: theme.border }]}>
        <View style={styles.summaryItem}>
          <ThemedText style={[styles.summaryValue, { color: theme.primary }]}>
            {item.totals.calories.toFixed(1)}
          </ThemedText>
          <ThemedText style={[styles.summaryLabel, { color: theme.textSecondary }]}>
            kcal
          </ThemedText>
        </View>
        <View style={styles.summaryItem}>
          <ThemedText style={[styles.summaryValue, { color: theme.success }]}>
            {item.totals.protein.toFixed(1)}g
          </ThemedText>
          <ThemedText style={[styles.summaryLabel, { color: theme.textSecondary }]}>
            Protein
          </ThemedText>
        </View>
        <View style={styles.summaryItem}>
          <ThemedText style={[styles.summaryValue, { color: theme.warning }]}>
            {item.totals.carbs.toFixed(1)}g
          </ThemedText>
          <ThemedText style={[styles.summaryLabel, { color: theme.textSecondary }]}>
            Kohlenhydrate
          </ThemedText>
        </View>
        <View style={styles.summaryItem}>
          <ThemedText style={[styles.summaryValue, { color: theme.error }]}>
            {item.totals.fat.toFixed(1)}g
          </ThemedText>
          <ThemedText style={[styles.summaryLabel, { color: theme.textSecondary }]}>
            Fett
          </ThemedText>
        </View>
      </View>

      {item.entries.map((entry, index) => (
        <View
          key={entry.id}
          style={[
            styles.entryItem,
            index < item.entries.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border },
          ]}
        >
          <View style={styles.entryInfo}>
            <ThemedText style={styles.entryName}>{entry.name}</ThemedText>
            <ThemedText style={[styles.entryAmount, { color: theme.textSecondary }]}>
              {entry.amount}
            </ThemedText>
          </View>
          <View style={styles.entryMacros}>
            <ThemedText style={[styles.entryCalories, { color: theme.primary }]}>
              {(entry.calories || 0).toFixed(1)} kcal
            </ThemedText>
            <View style={styles.entryMacroRow}>
              <ThemedText style={[styles.entryMacroValue, { color: theme.success }]}>
                {(entry.protein || 0).toFixed(1)}g P
              </ThemedText>
              <ThemedText style={[styles.entryMacroValue, { color: theme.warning }]}>
                {(entry.carbs || 0).toFixed(1)}g K
              </ThemedText>
              <ThemedText style={[styles.entryMacroValue, { color: theme.error }]}>
                {(entry.fat || 0).toFixed(1)}g F
              </ThemedText>
            </View>
          </View>
        </View>
      ))}
    </View>
  );

  const handleExportCSV = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const exportUrl = `${getApiUrl()}/api/clients/${clientId}/food-diary/export`;
      
      if (Platform.OS === "web") {
        window.open(exportUrl, "_blank");
      } else {
        await WebBrowser.openBrowserAsync(exportUrl);
      }
    } catch (error) {
      Alert.alert("Fehler", "Export konnte nicht gestartet werden.");
    }
  };

  const renderEmpty = () => (
    <EmptyState
      image={emptyDiaryImage}
      title="Keine Einträge"
      message="Der Kunde hat noch keine eigenen Lebensmittel hinzugefügt."
    />
  );

  if (isLoading) {
    return <LoadingScreen message="Lade Ernährungstagebuch..." />;
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <FlatList
        style={styles.list}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: headerHeight + Spacing.lg,
            paddingBottom: insets.bottom + Spacing.xl + 80,
          },
          groupedByDate.length === 0 && styles.emptyContent,
        ]}
        data={groupedByDate}
        renderItem={renderDayGroup}
        keyExtractor={(item) => item.date}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={theme.primary}
          />
        }
      />
      {entries && entries.length > 0 ? (
        <Pressable
          style={[styles.exportButton, { backgroundColor: theme.primary, bottom: insets.bottom + Spacing.xl }]}
          onPress={handleExportCSV}
        >
          <Feather name="download" size={22} color="#FFFFFF" />
          <ThemedText style={styles.exportButtonText}>CSV Export</ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  exportButton: {
    position: "absolute",
    right: Spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  exportButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  content: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.lg,
  },
  emptyContent: {
    flex: 1,
  },
  dayCard: {
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
  },
  dayHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: Spacing.lg,
    borderBottomWidth: 1,
  },
  dayTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  daySubtitle: {
    fontSize: 13,
  },
  daySummary: {
    flexDirection: "row",
    padding: Spacing.md,
    borderBottomWidth: 1,
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  summaryLabel: {
    fontSize: 10,
    marginTop: 2,
  },
  entryItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  entryInfo: {
    flex: 1,
  },
  entryName: {
    fontSize: 15,
    fontWeight: "500",
  },
  entryAmount: {
    fontSize: 13,
    marginTop: 2,
  },
  entryMacros: {
    alignItems: "flex-end",
  },
  entryCalories: {
    fontSize: 14,
    fontWeight: "600",
  },
  entryMacroRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginTop: 2,
  },
  entryMacroValue: {
    fontSize: 11,
    fontWeight: "500",
  },
});
