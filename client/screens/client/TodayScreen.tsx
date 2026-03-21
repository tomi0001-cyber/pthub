import React, { useState, useCallback } from "react";
import { View, StyleSheet, FlatList, RefreshControl, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { ProgressRing } from "@/components/ProgressRing";
import { MealCard } from "@/components/MealCard";
import { EmptyState } from "@/components/EmptyState";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/query-client";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { useSelectedDate } from "@/contexts/SelectedDateContext";

const emptyMealsImage = require("../../../assets/images/empty-meals.png");

interface MealFood {
  id: string;
  name: string;
  amount?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  completed: boolean;
  consumedGrams?: number;
}

interface Meal {
  id: string;
  mealType: string;
  foods: MealFood[];
}

interface DayData {
  dayNumber: number;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  meals: Meal[];
  consumedCalories: number;
  consumedProtein: number;
  consumedCarbs: number;
  consumedFat: number;
}

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme, isDark } = useTheme();
  const { clientData } = useAuth();
  const queryClient = useQueryClient();

  const { selectedDate, setSelectedDate } = useSelectedDate();
  
  const today = new Date();
  const todayDayOfWeek = today.getDay() === 0 ? 7 : today.getDay();

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDayIndex, setSelectedDayIndex] = useState(todayDayOfWeek - 1);

  const getWeekDates = (offset: number) => {
    const now = new Date();
    const currentDayOfWeek = now.getDay() === 0 ? 7 : now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - (currentDayOfWeek - 1) + offset * 7);
    monday.setHours(0, 0, 0, 0);
    
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d;
    });
  };

  const weekDates = getWeekDates(weekOffset);
  const selectedDay = selectedDayIndex + 1;

  const getDateString = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };
  
  const handleDayChange = (index: number) => {
    setSelectedDayIndex(index);
    setSelectedDate(getDateString(weekDates[index]));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleWeekChange = (direction: number) => {
    setWeekOffset((prev) => prev + direction);
    setSelectedDayIndex(direction > 0 ? 0 : 6);
    const newWeekDates = getWeekDates(weekOffset + direction);
    const newIndex = direction > 0 ? 0 : 6;
    setSelectedDate(getDateString(newWeekDates[newIndex]));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const isCurrentWeek = weekOffset === 0;
  const isToday = (date: Date) => {
    return getDateString(date) === getDateString(today);
  };

  const getWeekLabel = () => {
    const start = weekDates[0];
    const end = weekDates[6];
    const formatShort = (d: Date) =>
      `${d.getDate()}.${d.getMonth() + 1}.`;
    if (isCurrentWeek) return "Diese Woche";
    if (weekOffset === -1) return "Letzte Woche";
    if (weekOffset === 1) return "N\u00e4chste Woche";
    return `${formatShort(start)} - ${formatShort(end)}`;
  };

  const { data: dayData, isLoading, refetch, isRefetching } = useQuery<DayData>({
    queryKey: ["/api/clients", clientData?.id, "meal-plan", "day", selectedDay],
    enabled: !!clientData?.id,
  });

  interface FoodDiaryEntry {
    id: string;
    name: string;
    amount?: string;
    calories?: number;
    protein?: number;
    carbs?: number;
    fat?: number;
    mealType?: string;
  }

  const { data: ownEntries } = useQuery<FoodDiaryEntry[]>({
    queryKey: ["/api/clients", clientData?.id, "food-diary", selectedDate],
    enabled: !!clientData?.id,
  });

  // Calculate totals from own entries (manual customer entries)
  const ownEntriesTotals = React.useMemo(() => {
    if (!ownEntries || ownEntries.length === 0) {
      return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    }
    return ownEntries.reduce(
      (acc, entry) => ({
        calories: acc.calories + (entry.calories || 0),
        protein: acc.protein + (entry.protein || 0),
        carbs: acc.carbs + (entry.carbs || 0),
        fat: acc.fat + (entry.fat || 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [ownEntries]);

  // Combined totals: meal plan consumed + own entries
  const totalConsumedCalories = (dayData?.consumedCalories || 0) + ownEntriesTotals.calories;
  const totalConsumedProtein = (dayData?.consumedProtein || 0) + ownEntriesTotals.protein;
  const totalConsumedCarbs = (dayData?.consumedCarbs || 0) + ownEntriesTotals.carbs;
  const totalConsumedFat = (dayData?.consumedFat || 0) + ownEntriesTotals.fat;

  const toggleMutation = useMutation({
    mutationFn: async ({ foodId, completed }: { foodId: string; completed: boolean }) => {
      await apiRequest("PATCH", `/api/meal-foods/${foodId}`, { completed });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/clients", clientData?.id, "meal-plan", "day", selectedDay],
      });
    },
  });

  const gramsMutation = useMutation({
    mutationFn: async ({ foodId, grams }: { foodId: string; grams: number }) => {
      await apiRequest("PATCH", `/api/meal-foods/${foodId}`, { consumedGrams: grams });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/clients", clientData?.id, "meal-plan", "day", selectedDay],
      });
    },
  });

  const handleToggleFood = (foodId: string, completed: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleMutation.mutate({ foodId, completed });
  };

  const handleUpdateGrams = (foodId: string, grams: number) => {
    gramsMutation.mutate({ foodId, grams });
  };


  const caloriesProgress = dayData
    ? Math.min(totalConsumedCalories / (dayData.totalCalories || 1), 1)
    : 0;
  const proteinProgress = dayData
    ? Math.min(totalConsumedProtein / (dayData.totalProtein || 1), 1)
    : 0;
  const carbsProgress = dayData
    ? Math.min(totalConsumedCarbs / (dayData.totalCarbs || 1), 1)
    : 0;
  const fatProgress = dayData
    ? Math.min(totalConsumedFat / (dayData.totalFat || 1), 1)
    : 0;

  const dayNames = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

  const renderHeader = () => (
    <View>
      <View style={styles.weekNav}>
        <Pressable onPress={() => handleWeekChange(-1)} hitSlop={12} style={styles.weekNavButton}>
          <Feather name="chevron-left" size={22} color={theme.primary} />
        </Pressable>
        <ThemedText style={styles.weekLabel}>{getWeekLabel()}</ThemedText>
        <Pressable onPress={() => handleWeekChange(1)} hitSlop={12} style={styles.weekNavButton}>
          <Feather name="chevron-right" size={22} color={theme.primary} />
        </Pressable>
      </View>

      <View style={styles.daySelector}>
        {weekDates.map((date, index) => {
          const isSelected = selectedDayIndex === index;
          const isTodayDate = isToday(date);
          return (
            <Pressable
              key={index}
              style={[
                styles.dayButton,
                {
                  backgroundColor: isSelected
                    ? theme.primary
                    : theme.backgroundSecondary,
                },
                isTodayDate && !isSelected ? { borderWidth: 1.5, borderColor: theme.primary } : null,
              ]}
              onPress={() => handleDayChange(index)}
            >
              <ThemedText
                style={[
                  styles.dayButtonLabel,
                  { color: isSelected ? "#FFFFFF" : theme.textSecondary },
                ]}
              >
                {dayNames[index]}
              </ThemedText>
              <ThemedText
                style={[
                  styles.dayButtonDate,
                  { color: isSelected ? "#FFFFFF" : theme.text },
                ]}
              >
                {date.getDate()}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      <View
        style={[
          styles.progressContainer,
          { backgroundColor: theme.backgroundDefault },
          isDark ? null : Shadows.card,
        ]}
      >
        <View style={styles.progressRings}>
          <ProgressRing
            progress={caloriesProgress}
            size={80}
            strokeWidth={8}
            color={theme.primary}
            value={`${Math.round(totalConsumedCalories)}`}
            label="Kalorien"
            delay={0}
          />
          <ProgressRing
            progress={proteinProgress}
            size={80}
            strokeWidth={8}
            color={theme.success}
            value={`${Math.round(totalConsumedProtein)}g`}
            label="Protein"
            delay={100}
          />
          <ProgressRing
            progress={carbsProgress}
            size={80}
            strokeWidth={8}
            color={theme.warning}
            value={`${Math.round(totalConsumedCarbs)}g`}
            label="Kohlenh."
            delay={200}
          />
          <ProgressRing
            progress={fatProgress}
            size={80}
            strokeWidth={8}
            color={theme.error}
            value={`${Math.round(totalConsumedFat)}g`}
            label="Fett"
            delay={300}
          />
        </View>

        <View style={styles.macroSummary}>
          <View style={styles.macroItem}>
            <ThemedText style={[styles.macroValue, { color: theme.primary }]}>
              {Math.round(dayData?.totalCalories || 0)}
            </ThemedText>
            <ThemedText style={[styles.macroLabel, { color: theme.textSecondary }]}>
              Ziel kcal
            </ThemedText>
          </View>
          <View style={[styles.macroDivider, { backgroundColor: theme.border }]} />
          <View style={styles.macroItem}>
            <ThemedText style={[styles.macroValue, { color: theme.success }]}>
              {Math.round(dayData?.totalProtein || 0)}g
            </ThemedText>
            <ThemedText style={[styles.macroLabel, { color: theme.textSecondary }]}>
              Ziel Protein
            </ThemedText>
          </View>
          <View style={[styles.macroDivider, { backgroundColor: theme.border }]} />
          <View style={styles.macroItem}>
            <ThemedText style={[styles.macroValue, { color: theme.warning }]}>
              {Math.round(dayData?.totalCarbs || 0)}g
            </ThemedText>
            <ThemedText style={[styles.macroLabel, { color: theme.textSecondary }]}>
              Ziel Kohlenh.
            </ThemedText>
          </View>
          <View style={[styles.macroDivider, { backgroundColor: theme.border }]} />
          <View style={styles.macroItem}>
            <ThemedText style={[styles.macroValue, { color: theme.error }]}>
              {Math.round(dayData?.totalFat || 0)}g
            </ThemedText>
            <ThemedText style={[styles.macroLabel, { color: theme.textSecondary }]}>
              Ziel Fett
            </ThemedText>
          </View>
        </View>
      </View>

      <ThemedText type="h4" style={styles.mealsTitle}>
        Mahlzeiten - {dayNames[selectedDayIndex]}
      </ThemedText>
    </View>
  );

  const ownEntriesCalories = (ownEntries || []).reduce((sum, e) => sum + (e.calories || 0), 0);
  const ownEntriesProtein = (ownEntries || []).reduce((sum, e) => sum + (e.protein || 0), 0);
  const ownEntriesCarbs = (ownEntries || []).reduce((sum, e) => sum + (e.carbs || 0), 0);
  const ownEntriesFat = (ownEntries || []).reduce((sum, e) => sum + (e.fat || 0), 0);

  const renderOwnEntries = () => {
    if (!ownEntries || ownEntries.length === 0) return null;

    return (
      <View style={styles.ownEntriesSection}>
        <View style={styles.ownEntriesHeader}>
          <View style={styles.ownEntriesHeaderLeft}>
            <View style={[styles.ownEntriesIcon, { backgroundColor: theme.primary + "15" }]}>
              <Feather name="edit-3" size={18} color={theme.primary} />
            </View>
            <ThemedText type="h4">Eigene Einträge</ThemedText>
          </View>
          <ThemedText style={[styles.ownEntriesCount, { color: theme.textSecondary }]}>
            {ownEntries.length} {ownEntries.length === 1 ? "Eintrag" : "Einträge"}
          </ThemedText>
        </View>

        <View
          style={[
            styles.ownEntriesCard,
            { backgroundColor: theme.backgroundDefault },
            isDark ? null : Shadows.card,
          ]}
        >
          <View style={[styles.ownEntriesSummary, { borderBottomColor: theme.border }]}>
            <View style={styles.ownEntriesSummaryItem}>
              <ThemedText style={[styles.ownEntriesSummaryValue, { color: theme.primary }]}>
                {ownEntriesCalories.toFixed(1)}
              </ThemedText>
              <ThemedText style={[styles.ownEntriesSummaryLabel, { color: theme.textSecondary }]}>
                kcal
              </ThemedText>
            </View>
            <View style={styles.ownEntriesSummaryItem}>
              <ThemedText style={[styles.ownEntriesSummaryValue, { color: theme.success }]}>
                {ownEntriesProtein.toFixed(1)}g
              </ThemedText>
              <ThemedText style={[styles.ownEntriesSummaryLabel, { color: theme.textSecondary }]}>
                Protein
              </ThemedText>
            </View>
            <View style={styles.ownEntriesSummaryItem}>
              <ThemedText style={[styles.ownEntriesSummaryValue, { color: theme.warning }]}>
                {ownEntriesCarbs.toFixed(1)}g
              </ThemedText>
              <ThemedText style={[styles.ownEntriesSummaryLabel, { color: theme.textSecondary }]}>
                Kohlenhydrate
              </ThemedText>
            </View>
            <View style={styles.ownEntriesSummaryItem}>
              <ThemedText style={[styles.ownEntriesSummaryValue, { color: theme.error }]}>
                {ownEntriesFat.toFixed(1)}g
              </ThemedText>
              <ThemedText style={[styles.ownEntriesSummaryLabel, { color: theme.textSecondary }]}>
                Fett
              </ThemedText>
            </View>
          </View>

          {ownEntries.map((entry, index) => (
            <View
              key={entry.id}
              style={[
                styles.ownEntryItem,
                index < ownEntries.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border },
              ]}
            >
              <View style={styles.ownEntryInfo}>
                <ThemedText style={styles.ownEntryName}>{entry.name}</ThemedText>
                <ThemedText style={[styles.ownEntryAmount, { color: theme.textSecondary }]}>
                  {entry.amount}
                </ThemedText>
              </View>
              <ThemedText style={[styles.ownEntryCalories, { color: theme.textSecondary }]}>
                {(entry.calories || 0).toFixed(1)} kcal
              </ThemedText>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderItem = ({ item }: { item: Meal }) => (
    <MealCard
      mealType={item.mealType}
      foods={item.foods}
      onToggleFood={handleToggleFood}
      onUpdateGrams={handleUpdateGrams}
    />
  );

  const renderEmpty = () => (
    <EmptyState
      image={emptyMealsImage}
      title="Kein Ernährungsplan"
      message="Dein Trainer hat noch keinen Ernährungsplan für dich hochgeladen."
    />
  );

  if (isLoading) {
    return <LoadingScreen message="Lade Ernährungsplan..." />;
  }

  return (
    <FlatList
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: headerHeight + Spacing.lg,
          paddingBottom: tabBarHeight + Spacing.xl,
        },
        (!dayData?.meals || dayData.meals.length === 0) && !ownEntries?.length && styles.emptyContent,
      ]}
      scrollIndicatorInsets={{ bottom: insets.bottom }}
      data={dayData?.meals || []}
      renderItem={renderItem}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={renderHeader}
      ListEmptyComponent={(!ownEntries || ownEntries.length === 0) ? renderEmpty : null}
      ListFooterComponent={renderOwnEntries}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={refetch}
          tintColor={theme.primary}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  emptyContent: {
    flex: 1,
  },
  weekNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  weekNavButton: {
    padding: Spacing.xs,
  },
  weekLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  daySelector: {
    flexDirection: "row",
    gap: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  dayButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
  },
  dayButtonLabel: {
    fontSize: 11,
    fontWeight: "500",
    marginBottom: 2,
  },
  dayButtonDate: {
    fontSize: 15,
    fontWeight: "700",
  },
  progressContainer: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  progressRings: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: Spacing.lg,
  },
  macroSummary: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  macroItem: {
    alignItems: "center",
    paddingHorizontal: Spacing.xl,
  },
  macroValue: {
    fontSize: 18,
    fontWeight: "700",
  },
  macroLabel: {
    fontSize: 12,
    marginTop: 2,
  },
  macroDivider: {
    width: 1,
    height: 30,
  },
  mealsTitle: {
    marginBottom: Spacing.md,
  },
  ownEntriesSection: {
    marginTop: Spacing.xl,
  },
  ownEntriesHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  ownEntriesHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  ownEntriesIcon: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.xs,
    alignItems: "center",
    justifyContent: "center",
  },
  ownEntriesCount: {
    fontSize: 13,
  },
  ownEntriesCard: {
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
  },
  ownEntriesSummary: {
    flexDirection: "row",
    padding: Spacing.md,
    borderBottomWidth: 1,
  },
  ownEntriesSummaryItem: {
    flex: 1,
    alignItems: "center",
  },
  ownEntriesSummaryValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  ownEntriesSummaryLabel: {
    fontSize: 10,
    marginTop: 2,
  },
  ownEntryItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  ownEntryInfo: {
    flex: 1,
  },
  ownEntryName: {
    fontSize: 15,
    fontWeight: "500",
  },
  ownEntryAmount: {
    fontSize: 13,
    marginTop: 2,
  },
  ownEntryCalories: {
    fontSize: 13,
    fontWeight: "500",
  },
});
