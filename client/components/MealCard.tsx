import React, { useState } from "react";
import { View, StyleSheet, Pressable, TextInput, Modal } from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";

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

interface MealCardProps {
  mealType: string;
  foods: MealFood[];
  onToggleFood: (foodId: string, completed: boolean) => void;
  onUpdateGrams?: (foodId: string, grams: number) => void;
}

export function MealCard({ mealType, foods, onToggleFood, onUpdateGrams }: MealCardProps) {
  const { theme, isDark } = useTheme();

  const totalCalories = foods.reduce((sum, f) => sum + (f.calories || 0), 0);
  const totalProtein = foods.reduce((sum, f) => sum + (f.protein || 0), 0);
  const totalCarbs = foods.reduce((sum, f) => sum + (f.carbs || 0), 0);
  const totalFat = foods.reduce((sum, f) => sum + (f.fat || 0), 0);

  const getMealIcon = (type: string): keyof typeof Feather.glyphMap => {
    const lower = type.toLowerCase();
    if (lower.includes("frühstück") || lower.includes("breakfast")) return "sunrise";
    if (lower.includes("snack")) return "coffee";
    if (lower.includes("mittag") || lower.includes("lunch")) return "sun";
    if (lower.includes("abend") || lower.includes("dinner")) return "moon";
    return "circle";
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.backgroundDefault,
        },
        isDark ? null : Shadows.card,
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconContainer, { backgroundColor: theme.primary + "15" }]}>
            <Feather name={getMealIcon(mealType)} size={18} color={theme.primary} />
          </View>
          <ThemedText type="h4">{mealType}</ThemedText>
        </View>
        <View style={styles.headerRight}>
          <ThemedText style={[styles.macroText, { color: theme.textSecondary }]}>
            {Math.round(totalCalories)} kcal
          </ThemedText>
        </View>
      </View>

      <View style={[styles.macroBar, { borderTopColor: theme.border }]}>
        <View style={styles.macroBarItem}>
          <ThemedText style={[styles.macroBarValue, { color: theme.success }]}>
            {totalProtein.toFixed(1)}g
          </ThemedText>
          <ThemedText style={[styles.macroBarLabel, { color: theme.textSecondary }]}>
            Protein
          </ThemedText>
        </View>
        <View style={styles.macroBarItem}>
          <ThemedText style={[styles.macroBarValue, { color: theme.warning }]}>
            {totalCarbs.toFixed(1)}g
          </ThemedText>
          <ThemedText style={[styles.macroBarLabel, { color: theme.textSecondary }]}>
            Kohlenhydrate
          </ThemedText>
        </View>
        <View style={styles.macroBarItem}>
          <ThemedText style={[styles.macroBarValue, { color: theme.error }]}>
            {totalFat.toFixed(1)}g
          </ThemedText>
          <ThemedText style={[styles.macroBarLabel, { color: theme.textSecondary }]}>
            Fett
          </ThemedText>
        </View>
      </View>

      <View style={styles.foodList}>
        {foods.map((food, index) => (
          <FoodItem
            key={food.id}
            food={food}
            isLast={index === foods.length - 1}
            onToggle={() => onToggleFood(food.id, !food.completed)}
            onUpdateGrams={onUpdateGrams}
          />
        ))}
      </View>
    </View>
  );
}

interface FoodItemProps {
  food: MealFood;
  isLast: boolean;
  onToggle: () => void;
  onUpdateGrams?: (foodId: string, grams: number) => void;
}

function FoodItem({ food, isLast, onToggle, onUpdateGrams }: FoodItemProps) {
  const { theme } = useTheme();
  const scale = useSharedValue(1);
  const checkScale = useSharedValue(1);
  const [showGramModal, setShowGramModal] = useState(false);
  const [gramInput, setGramInput] = useState(food.consumedGrams?.toString() || "");

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const checkAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  const handlePress = () => {
    scale.value = withSpring(0.95, { damping: 15 });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowGramModal(true);
    setTimeout(() => {
      scale.value = withSpring(1, { damping: 15 });
    }, 100);
  };

  // Quick tick - mark as consumed with trainer's target value
  const handleQuickTick = () => {
    checkScale.value = withSpring(0.8, { damping: 15 });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    const targetGrams = food.amount ? parseFloat(food.amount.replace(/[^\d.]/g, "")) || 100 : 100;
    
    if (food.consumedGrams === targetGrams) {
      // If already at target, reset to 0
      if (onUpdateGrams) {
        onUpdateGrams(food.id, 0);
      }
      if (food.completed) {
        onToggle();
      }
    } else {
      // Set to target value
      if (onUpdateGrams) {
        onUpdateGrams(food.id, targetGrams);
      }
      if (!food.completed) {
        onToggle();
      }
    }
    
    setTimeout(() => {
      checkScale.value = withSpring(1, { damping: 15 });
    }, 100);
  };

  const handleSaveGrams = () => {
    const grams = parseFloat(gramInput) || 0;
    if (onUpdateGrams) {
      onUpdateGrams(food.id, grams);
    }
    if (grams > 0 && !food.completed) {
      onToggle();
    } else if (grams === 0 && food.completed) {
      onToggle();
    }
    setShowGramModal(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const expectedGrams = food.amount ? parseFloat(food.amount.replace(/[^\d.]/g, "")) || 100 : 100;
  const consumedGrams = food.consumedGrams || 0;
  const progressPercent = Math.min((consumedGrams / expectedGrams) * 100, 100);
  const isAtTarget = consumedGrams >= expectedGrams;

  return (
    <>
      <Animated.View
        style={[
          styles.foodItem,
          !isLast && { borderBottomWidth: 1, borderBottomColor: theme.border },
          animatedStyle,
        ]}
      >
        {/* Quick tick checkbox */}
        <Pressable onPress={handleQuickTick} hitSlop={8}>
          <Animated.View
            style={[
              styles.checkBox,
              {
                backgroundColor: isAtTarget ? theme.primary : "transparent",
                borderColor: isAtTarget ? theme.primary : theme.border,
              },
              checkAnimatedStyle,
            ]}
          >
            {isAtTarget ? (
              <Feather name="check" size={14} color="#fff" />
            ) : null}
          </Animated.View>
        </Pressable>

        <Pressable onPress={handlePress} style={styles.foodItemContent}>
          <View style={styles.gramInputContainer}>
            <View
              style={[
                styles.gramBadge,
                {
                  backgroundColor: consumedGrams > 0 ? theme.primary : theme.backgroundDefault,
                  borderColor: consumedGrams > 0 ? theme.primary : theme.border,
                },
              ]}
            >
              <ThemedText
                style={[
                  styles.gramBadgeText,
                  { color: consumedGrams > 0 ? "#fff" : theme.textSecondary },
                ]}
              >
                {consumedGrams > 0 ? `${consumedGrams}g` : "0g"}
              </ThemedText>
            </View>
          </View>

          <View style={styles.foodInfo}>
            <ThemedText
              style={[
                styles.foodName,
                food.completed && { opacity: 0.7 },
              ]}
            >
              {food.name}
            </ThemedText>
            <View style={styles.foodAmountRow}>
              {food.amount ? (
                <ThemedText style={[styles.foodAmount, { color: theme.textSecondary }]}>
                  Ziel: {food.amount}
                </ThemedText>
              ) : null}
              {consumedGrams > 0 ? (
                <ThemedText style={[styles.progressText, { color: theme.primary }]}>
                  {" "}({progressPercent.toFixed(0)}%)
                </ThemedText>
              ) : null}
            </View>
          </View>

          <View style={styles.foodNutrition}>
            <ThemedText style={[styles.nutritionValue, { color: theme.textSecondary }]}>
              {food.calories ? `${food.calories.toFixed(1)} kcal` : ""}
            </ThemedText>
            <ThemedText style={[styles.nutritionSubValue, { color: theme.textSecondary }]}>
              P: {food.protein?.toFixed(1) || 0}g | K: {food.carbs?.toFixed(1) || 0}g | F: {food.fat?.toFixed(1) || 0}g
            </ThemedText>
          </View>
        </Pressable>
      </Animated.View>

      <Modal visible={showGramModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.cardBg }]}>
            <ThemedText type="h2" style={[styles.modalTitle, { color: theme.textPrimary }]}>
              Gramm eingeben
            </ThemedText>
            <ThemedText style={[styles.modalFoodName, { color: theme.textPrimary }]}>
              {food.name}
            </ThemedText>
            <ThemedText style={[styles.modalTarget, { color: theme.textSecondary }]}>
              Ziel: {food.amount || "Keine Angabe"}
            </ThemedText>

            <View style={[styles.gramInputWrapper, { backgroundColor: theme.backgroundTertiary, borderColor: theme.border }]}>
              <TextInput
                style={[styles.gramTextInput, { color: theme.textPrimary }]}
                value={gramInput}
                onChangeText={setGramInput}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textSecondary}
                autoFocus
              />
              <ThemedText style={[styles.gramUnit, { color: theme.textPrimary }]}>g</ThemedText>
            </View>

            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalButton, { backgroundColor: theme.backgroundTertiary }]}
                onPress={() => setShowGramModal(false)}
              >
                <ThemedText style={{ color: theme.textPrimary }}>Abbrechen</ThemedText>
              </Pressable>
              <Button onPress={handleSaveGrams} style={styles.modalSaveButton}>
                Speichern
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.xs,
    alignItems: "center",
    justifyContent: "center",
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  macroText: {
    fontSize: 14,
    fontWeight: "600",
  },
  macroBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    marginHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  macroBarItem: {
    flex: 1,
    alignItems: "center",
  },
  macroBarValue: {
    fontSize: 13,
    fontWeight: "600",
  },
  macroBarLabel: {
    fontSize: 10,
    marginTop: 1,
  },
  foodList: {
    paddingHorizontal: Spacing.lg,
  },
  foodItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.md,
  },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: BorderRadius.xs,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.sm,
  },
  foodItemContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  gramInputContainer: {
    marginRight: Spacing.md,
  },
  gramBadge: {
    minWidth: 44,
    height: 28,
    borderRadius: BorderRadius.sm,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.sm,
  },
  gramBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  foodInfo: {
    flex: 1,
  },
  foodName: {
    fontSize: 15,
    fontWeight: "500",
  },
  foodAmount: {
    fontSize: 13,
    marginTop: 2,
  },
  foodAmountRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  progressText: {
    fontSize: 12,
    fontWeight: "600",
  },
  foodNutrition: {
    alignItems: "flex-end",
  },
  nutritionValue: {
    fontSize: 13,
    fontWeight: "500",
  },
  nutritionSubValue: {
    fontSize: 10,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.85)",
    padding: Spacing.xl,
  },
  modalContent: {
    width: "100%",
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
  },
  modalTitle: {
    textAlign: "center",
    marginBottom: Spacing.md,
    fontSize: 24,
  },
  modalFoodName: {
    textAlign: "center",
    marginBottom: Spacing.xs,
    fontSize: 18,
    fontWeight: "600",
  },
  modalTarget: {
    textAlign: "center",
    fontSize: 15,
    marginBottom: Spacing.xl,
  },
  gramInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.lg,
    height: 56,
    marginBottom: Spacing.xl,
  },
  gramTextInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: "600",
    textAlign: "center",
  },
  gramUnit: {
    fontSize: 20,
    fontWeight: "500",
  },
  modalButtons: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  modalButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.lg,
  },
  modalSaveButton: {
    flex: 1,
  },
});
