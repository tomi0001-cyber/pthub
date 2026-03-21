import React, { useState, useEffect } from "react";
import { View, StyleSheet, FlatList, Pressable, Alert, Modal, ScrollView, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";

import { ThemedText } from "@/components/ThemedText";
import { TextInput } from "@/components/TextInput";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useTheme } from "@/hooks/useTheme";
import { apiRequest } from "@/lib/query-client";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";

type ParamList = {
  MealPlanEditor: { clientId: string };
};

interface MealFood {
  id?: string;
  name: string;
  amount: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

interface Meal {
  id?: string;
  mealType: string;
  foods: MealFood[];
}

interface MealPlanDay {
  dayNumber: number;
  meals: Meal[];
}

const MEAL_TYPES = ["Frühstück", "Snack 1", "Mittagessen", "Snack 2", "Abendessen"];
const DAY_NAMES = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

export default function MealPlanEditorScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme, isDark } = useTheme();
  const route = useRoute<RouteProp<ParamList, "MealPlanEditor">>();
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const { clientId } = route.params;

  const [selectedDay, setSelectedDay] = useState(1);
  const [mealPlanDays, setMealPlanDays] = useState<MealPlanDay[]>([]);
  const [showAddFoodModal, setShowAddFoodModal] = useState(false);
  const [selectedMealType, setSelectedMealType] = useState("");
  const [newFoodInput, setNewFoodInput] = useState({
    name: "",
    amount: "",
    calories: "",
    protein: "",
    carbs: "",
    fat: "",
  });
  const [modalTab, setModalTab] = useState<"manual" | "existing">("existing");

  const { data: existingPlan, isLoading } = useQuery({
    queryKey: ["/api/clients", clientId, "meal-plan", "edit"],
    enabled: !!clientId,
  });

  useEffect(() => {
    // Always create all 7 days, merging any existing data
    const fullWeek: MealPlanDay[] = [];
    for (let i = 1; i <= 7; i++) {
      // Check if this day exists in the API response
      const existingDay = existingPlan?.days?.find((d: MealPlanDay) => d.dayNumber === i);
      
      if (existingDay) {
        // Ensure all meal types exist for this day
        const mergedMeals = MEAL_TYPES.map((type) => {
          const existingMeal = existingDay.meals.find((m: Meal) => m.mealType === type);
          return existingMeal || { mealType: type, foods: [] };
        });
        fullWeek.push({
          dayNumber: i,
          meals: mergedMeals,
        });
      } else {
        // Create empty day with all meal types
        fullWeek.push({
          dayNumber: i,
          meals: MEAL_TYPES.map((type) => ({ mealType: type, foods: [] })),
        });
      }
    }
    setMealPlanDays(fullWeek);
  }, [existingPlan]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/clients/${clientId}/meal-plan`, {
        days: mealPlanDays,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Erfolg", "Ernährungsplan wurde gespeichert.", [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    },
    onError: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Fehler", "Speichern fehlgeschlagen.");
    },
  });

  const currentDay = mealPlanDays.find((d) => d.dayNumber === selectedDay);

  const parseDecimal = (value: string): number => {
    const normalized = value.replace(",", ".");
    return parseFloat(normalized) || 0;
  };

  const handleAddFood = (mealType: string) => {
    setSelectedMealType(mealType);
    setNewFoodInput({ name: "", amount: "", calories: "", protein: "", carbs: "", fat: "" });
    // Default to existing tab if there are foods, otherwise manual
    setModalTab(getUniqueFoods().length > 0 ? "existing" : "manual");
    setShowAddFoodModal(true);
  };

  const handleSaveFood = () => {
    if (!newFoodInput.name.trim() || !newFoodInput.amount.trim()) {
      Alert.alert("Fehler", "Name und Menge sind erforderlich.");
      return;
    }

    const foodToSave: MealFood = {
      name: newFoodInput.name,
      amount: newFoodInput.amount,
      calories: parseDecimal(newFoodInput.calories),
      protein: parseDecimal(newFoodInput.protein),
      carbs: parseDecimal(newFoodInput.carbs),
      fat: parseDecimal(newFoodInput.fat),
    };

    const updatedDays = mealPlanDays.map((day) => {
      if (day.dayNumber === selectedDay) {
        return {
          ...day,
          meals: day.meals.map((meal) => {
            if (meal.mealType === selectedMealType) {
              return {
                ...meal,
                foods: [...meal.foods, foodToSave],
              };
            }
            return meal;
          }),
        };
      }
      return day;
    });

    setMealPlanDays(updatedDays);
    setShowAddFoodModal(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleRemoveFood = (mealType: string, foodIndex: number) => {
    const updatedDays = mealPlanDays.map((day) => {
      if (day.dayNumber === selectedDay) {
        return {
          ...day,
          meals: day.meals.map((meal) => {
            if (meal.mealType === mealType) {
              return {
                ...meal,
                foods: meal.foods.filter((_, idx) => idx !== foodIndex),
              };
            }
            return meal;
          }),
        };
      }
      return day;
    });

    setMealPlanDays(updatedDays);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Get unique foods from all days (for "Recently Used" feature)
  const getUniqueFoods = (): MealFood[] => {
    const foodMap = new Map<string, MealFood>();
    mealPlanDays.forEach((day) => {
      day.meals.forEach((meal) => {
        meal.foods.forEach((food) => {
          // Use name + amount as key to avoid duplicates
          const key = `${food.name}-${food.amount}`;
          if (!foodMap.has(key)) {
            foodMap.set(key, food);
          }
        });
      });
    });
    return Array.from(foodMap.values());
  };

  const handleQuickAddFood = (food: MealFood) => {
    const foodToAdd: MealFood = {
      name: food.name,
      amount: food.amount,
      calories: food.calories,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
    };

    const updatedDays = mealPlanDays.map((day) => {
      if (day.dayNumber === selectedDay) {
        return {
          ...day,
          meals: day.meals.map((meal) => {
            if (meal.mealType === selectedMealType) {
              return {
                ...meal,
                foods: [...meal.foods, foodToAdd],
              };
            }
            return meal;
          }),
        };
      }
      return day;
    });

    setMealPlanDays(updatedDays);
    setShowAddFoodModal(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const calculateDayTotals = (day: MealPlanDay) => {
    let calories = 0, protein = 0, carbs = 0, fat = 0;
    day.meals.forEach((meal) => {
      meal.foods.forEach((food) => {
        calories += food.calories || 0;
        protein += food.protein || 0;
        carbs += food.carbs || 0;
        fat += food.fat || 0;
      });
    });
    return { calories, protein, carbs, fat };
  };

  if (isLoading) {
    return <LoadingScreen message="Lade Ernährungsplan..." />;
  }

  const totals = currentDay ? calculateDayTotals(currentDay) : { calories: 0, protein: 0, carbs: 0, fat: 0 };

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <View style={[styles.daySelector, { paddingTop: headerHeight + Spacing.md }]}>
        <FlatList
          horizontal
          data={[1, 2, 3, 4, 5, 6, 7]}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.daySelectorContent}
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.dayTab,
                { backgroundColor: selectedDay === item ? theme.primary : theme.cardBg },
              ]}
              onPress={() => setSelectedDay(item)}
            >
              <ThemedText
                style={[
                  styles.dayTabText,
                  { color: selectedDay === item ? "#fff" : theme.textPrimary },
                ]}
              >
                {DAY_NAMES[item - 1].substring(0, 2)}
              </ThemedText>
            </Pressable>
          )}
          keyExtractor={(item) => item.toString()}
        />
      </View>

      <View style={[styles.totalsBar, { backgroundColor: theme.cardBg }]}>
        <View style={styles.totalItem}>
          <ThemedText style={[styles.totalValue, { color: theme.primary }]}>{totals.calories}</ThemedText>
          <ThemedText style={[styles.totalLabel, { color: theme.textSecondary }]}>kcal</ThemedText>
        </View>
        <View style={styles.totalItem}>
          <ThemedText style={[styles.totalValue, { color: theme.success }]}>{totals.protein}g</ThemedText>
          <ThemedText style={[styles.totalLabel, { color: theme.textSecondary }]}>Protein</ThemedText>
        </View>
        <View style={styles.totalItem}>
          <ThemedText style={[styles.totalValue, { color: theme.warning }]}>{totals.carbs}g</ThemedText>
          <ThemedText style={[styles.totalLabel, { color: theme.textSecondary }]}>Kohlenhydrate</ThemedText>
        </View>
        <View style={styles.totalItem}>
          <ThemedText style={[styles.totalValue, { color: theme.error }]}>{totals.fat}g</ThemedText>
          <ThemedText style={[styles.totalLabel, { color: theme.textSecondary }]}>Fett</ThemedText>
        </View>
      </View>

      <FlatList
        data={currentDay?.meals || []}
        contentContainerStyle={[
          styles.mealsList,
          { paddingBottom: insets.bottom + Spacing["3xl"] + 70 },
        ]}
        renderItem={({ item: meal }) => (
          <Card style={[styles.mealCard, isDark ? null : Shadows.card]}>
            <View style={styles.mealHeader}>
              <ThemedText type="h4">{meal.mealType}</ThemedText>
              <Pressable
                style={[styles.addFoodButton, { backgroundColor: theme.primary + "15" }]}
                onPress={() => handleAddFood(meal.mealType)}
              >
                <Feather name="plus" size={18} color={theme.primary} />
              </Pressable>
            </View>

            {meal.foods.length === 0 ? (
              <ThemedText style={[styles.emptyMeal, { color: theme.textSecondary }]}>
                Keine Lebensmittel
              </ThemedText>
            ) : (
              meal.foods.map((food, idx) => (
                <View key={idx} style={[styles.foodItem, { borderTopColor: theme.border }]}>
                  <View style={styles.foodInfo}>
                    <ThemedText style={styles.foodName}>{food.name}</ThemedText>
                    <ThemedText style={[styles.foodAmount, { color: theme.textSecondary }]}>
                      {food.amount} - {food.calories} kcal
                    </ThemedText>
                  </View>
                  <Pressable onPress={() => handleRemoveFood(meal.mealType, idx)}>
                    <Feather name="trash-2" size={18} color={theme.error} />
                  </Pressable>
                </View>
              ))
            )}
          </Card>
        )}
        keyExtractor={(item) => item.mealType}
      />

      <Pressable
        style={[
          styles.saveButton,
          { backgroundColor: theme.primary, bottom: insets.bottom + Spacing.xl },
          Shadows.fab,
        ]}
        onPress={() => saveMutation.mutate()}
        disabled={saveMutation.isPending}
      >
        <Feather name="save" size={24} color="#fff" />
        <ThemedText style={styles.saveButtonText}>
          {saveMutation.isPending ? "Speichern..." : "Speichern"}
        </ThemedText>
      </Pressable>

      <Modal visible={showAddFoodModal} transparent animationType="slide">
        <KeyboardAvoidingView 
          style={styles.modalOverlay}
          behavior="padding"
          keyboardVerticalOffset={0}
        >
          <View style={[styles.modalContent, { backgroundColor: theme.backgroundDefault }]}>
            <View style={styles.modalHeader}>
              <ThemedText type="h3" style={{ color: theme.text }}>Lebensmittel hinzufügen</ThemedText>
              <Pressable onPress={() => setShowAddFoodModal(false)} hitSlop={12}>
                <Feather name="x" size={24} color={theme.text} />
              </Pressable>
            </View>

            {/* Tab Switcher */}
            <View style={[styles.tabBar, { backgroundColor: theme.backgroundSecondary }]}>
              <Pressable
                style={[
                  styles.tab,
                  modalTab === "existing" && { backgroundColor: theme.primary },
                ]}
                onPress={() => setModalTab("existing")}
              >
                <Feather 
                  name="list" 
                  size={16} 
                  color={modalTab === "existing" ? "#fff" : theme.textSecondary} 
                />
                <ThemedText 
                  style={[
                    styles.tabText, 
                    { color: modalTab === "existing" ? "#fff" : theme.textSecondary }
                  ]}
                >
                  Vorhanden
                </ThemedText>
              </Pressable>
              <Pressable
                style={[
                  styles.tab,
                  modalTab === "manual" && { backgroundColor: theme.primary },
                ]}
                onPress={() => setModalTab("manual")}
              >
                <Feather 
                  name="edit-3" 
                  size={16} 
                  color={modalTab === "manual" ? "#fff" : theme.textSecondary} 
                />
                <ThemedText 
                  style={[
                    styles.tabText, 
                    { color: modalTab === "manual" ? "#fff" : theme.textSecondary }
                  ]}
                >
                  Neu erstellen
                </ThemedText>
              </Pressable>
            </View>

            <ScrollView 
              style={styles.modalScroll}
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {modalTab === "existing" ? (
                <View style={styles.recentFoodsSection}>
                  {getUniqueFoods().length > 0 ? (
                    <View style={styles.recentFoodsList}>
                      {getUniqueFoods().map((food, index) => (
                        <Pressable
                          key={`${food.name}-${food.amount}-${index}`}
                          style={[styles.recentFoodItem, { backgroundColor: theme.primary + "15", borderColor: theme.primary + "30" }]}
                          onPress={() => handleQuickAddFood(food)}
                        >
                          <View style={styles.recentFoodInfo}>
                            <ThemedText style={[styles.recentFoodName, { color: theme.text }]} numberOfLines={1}>
                              {food.name}
                            </ThemedText>
                            <ThemedText style={[styles.recentFoodAmount, { color: theme.textSecondary }]} numberOfLines={1}>
                              {food.amount} • {food.calories}kcal
                            </ThemedText>
                          </View>
                          <Feather name="plus" size={18} color={theme.primary} />
                        </Pressable>
                      ))}
                    </View>
                  ) : (
                    <View style={styles.emptyState}>
                      <Feather name="inbox" size={48} color={theme.textSecondary} />
                      <ThemedText style={[styles.emptyStateText, { color: theme.textSecondary }]}>
                        Noch keine Lebensmittel vorhanden
                      </ThemedText>
                      <ThemedText style={[styles.emptyStateHint, { color: theme.textSecondary }]}>
                        Erstelle neue Einträge im Tab "Neu erstellen"
                      </ThemedText>
                    </View>
                  )}
                </View>
              ) : (
                <>
                  <TextInput
                label="Name *"
                placeholder="z.B. Haferflocken"
                value={newFoodInput.name}
                onChangeText={(t) => setNewFoodInput((p) => ({ ...p, name: t }))}
                icon="tag"
              />

              <TextInput
                label="Menge *"
                placeholder="z.B. 100g"
                value={newFoodInput.amount}
                onChangeText={(t) => setNewFoodInput((p) => ({ ...p, amount: t }))}
                icon="hash"
              />

              <ThemedText style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                Nährwerte pro angegebener Menge
              </ThemedText>

              <View style={styles.nutritionRow}>
                <View style={styles.nutritionField}>
                  <TextInput
                    label="Kalorien (kcal)"
                    placeholder="0"
                    value={newFoodInput.calories}
                    onChangeText={(t) => setNewFoodInput((p) => ({ ...p, calories: t }))}
                    keyboardType="numbers-and-punctuation"
                  />
                  <ThemedText style={[styles.fieldHint, { color: theme.textSecondary }]}>
                    Energiegehalt
                  </ThemedText>
                </View>
                <View style={styles.nutritionField}>
                  <TextInput
                    label="Protein (g)"
                    placeholder="0"
                    value={newFoodInput.protein}
                    onChangeText={(t) => setNewFoodInput((p) => ({ ...p, protein: t }))}
                    keyboardType="numbers-and-punctuation"
                  />
                  <ThemedText style={[styles.fieldHint, { color: theme.textSecondary }]}>
                    Eiweiß/Protein
                  </ThemedText>
                </View>
              </View>

              <View style={styles.nutritionRow}>
                <View style={styles.nutritionField}>
                  <TextInput
                    label="Kohlenhydrate (g)"
                    placeholder="0"
                    value={newFoodInput.carbs}
                    onChangeText={(t) => setNewFoodInput((p) => ({ ...p, carbs: t }))}
                    keyboardType="numbers-and-punctuation"
                  />
                  <ThemedText style={[styles.fieldHint, { color: theme.textSecondary }]}>
                    Zucker + Stärke
                  </ThemedText>
                </View>
                <View style={styles.nutritionField}>
                  <TextInput
                    label="Fett (g)"
                    placeholder="0"
                    value={newFoodInput.fat}
                    onChangeText={(t) => setNewFoodInput((p) => ({ ...p, fat: t }))}
                    keyboardType="numbers-and-punctuation"
                  />
                  <ThemedText style={[styles.fieldHint, { color: theme.textSecondary }]}>
                    Gesamtfett
                  </ThemedText>
                </View>
              </View>

              <Button onPress={handleSaveFood} style={styles.modalButton}>
                Hinzufügen
              </Button>
            </>
          )}
          </ScrollView>
        </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  daySelector: {
    paddingBottom: Spacing.md,
  },
  daySelectorContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  dayTab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  dayTabText: {
    fontWeight: "600",
    fontSize: 14,
  },
  totalsBar: {
    flexDirection: "row",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  totalItem: {
    flex: 1,
    alignItems: "center",
  },
  totalValue: {
    fontSize: 16,
    fontWeight: "700",
  },
  totalLabel: {
    fontSize: 10,
    marginTop: 2,
  },
  mealsList: {
    paddingHorizontal: Spacing.lg,
  },
  mealCard: {
    marginBottom: Spacing.md,
  },
  mealHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  addFoodButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyMeal: {
    fontStyle: "italic",
    fontSize: 14,
  },
  foodItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: Spacing.sm,
    marginTop: Spacing.sm,
    borderTopWidth: 1,
  },
  foodInfo: {
    flex: 1,
  },
  foodName: {
    fontWeight: "500",
  },
  foodAmount: {
    fontSize: 13,
    marginTop: 2,
  },
  saveButton: {
    position: "absolute",
    right: Spacing.xl,
    left: Spacing.xl,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.full,
  },
  saveButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.85)",
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: Spacing.xl,
    paddingHorizontal: Spacing.xl,
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  modalScroll: {
    flexGrow: 0,
  },
  modalScrollContent: {
    paddingBottom: 40,
  },
  nutritionRow: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  nutritionField: {
    flex: 1,
  },
  modalButton: {
    marginTop: Spacing.md,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: Spacing.sm,
    marginTop: Spacing.sm,
  },
  fieldHint: {
    fontSize: 11,
    marginTop: 2,
    marginBottom: Spacing.xs,
  },
  recentFoodsSection: {
    marginBottom: Spacing.sm,
  },
  recentFoodsList: {
    gap: Spacing.sm,
  },
  recentFoodItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  recentFoodInfo: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  recentFoodName: {
    fontSize: 14,
    fontWeight: "600",
  },
  recentFoodAmount: {
    fontSize: 12,
    marginTop: 2,
  },
  divider: {
    height: 1,
    marginTop: Spacing.lg,
  },
  tabBar: {
    flexDirection: "row",
    borderRadius: BorderRadius.md,
    padding: 4,
    marginBottom: Spacing.md,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    gap: Spacing.xs,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing["2xl"],
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: Spacing.md,
  },
  emptyStateHint: {
    fontSize: 13,
    marginTop: Spacing.xs,
    textAlign: "center",
  },
});
