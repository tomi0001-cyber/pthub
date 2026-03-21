import React, { useState, useRef } from "react";
import { View, StyleSheet, FlatList, Pressable, TextInput as RNTextInput, Platform, Alert, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { useSelectedDate } from "@/contexts/SelectedDateContext";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";

type Mode = "search" | "scan";

interface FoodResult {
  id: string;
  name: string;
  brand?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servingSize?: string;
}

interface MealFood {
  id: string;
  name: string;
  amount?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

interface Meal {
  id: string;
  mealType: string;
  foods: MealFood[];
}

interface DayData {
  dayNumber: number;
  meals: Meal[];
}

export default function AddFoodScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme, isDark } = useTheme();
  const { clientData } = useAuth();
  const { selectedDate } = useSelectedDate();
  const queryClient = useQueryClient();
  const cameraRef = useRef<any>(null);

  const [mode, setMode] = useState<Mode>("search");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FoodResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [showGramModal, setShowGramModal] = useState(false);
  const [selectedFood, setSelectedFood] = useState<FoodResult | null>(null);
  const [gramInput, setGramInput] = useState("100");

  const { data: recentFoods } = useQuery<Array<{
    id: string;
    name: string;
    lastAmount: string;
    lastGrams: number;
    caloriesPer100g: number;
    proteinPer100g: number;
    carbsPer100g: number;
    fatPer100g: number;
  }>>({
    queryKey: ["/api/clients", clientData?.id, "food-diary", "recent"],
    enabled: !!clientData?.id,
  });

  // Get current day number (1=Monday, 7=Sunday)
  const today = new Date();
  const dayOfWeek = today.getDay();
  const currentDay = dayOfWeek === 0 ? 7 : dayOfWeek;

  // Fetch meal plan data to get trainer's target values
  const { data: dayData } = useQuery<DayData>({
    queryKey: ["/api/clients", clientData?.id, "meal-plan", "day", currentDay],
    enabled: !!clientData?.id,
  });

  // Helper to find trainer's target gram value for a food by name
  const findTrainerTargetGrams = (foodName: string): string => {
    if (!dayData?.meals || !foodName) return "100";
    
    const normalizedSearchName = foodName.toLowerCase().trim();
    if (!normalizedSearchName) return "100";
    
    for (const meal of dayData.meals) {
      for (const food of meal.foods) {
        if (!food.name) continue;
        const normalizedFoodName = food.name.toLowerCase().trim();
        // Check if the food name matches (partial match)
        if (normalizedFoodName.includes(normalizedSearchName) || 
            normalizedSearchName.includes(normalizedFoodName)) {
          // Extract gram value from amount string (e.g., "150g" → "150")
          if (food.amount) {
            const gramMatch = food.amount.match(/(\d+)/);
            if (gramMatch && gramMatch[1]) {
              return gramMatch[1];
            }
          }
        }
      }
    }
    return "100";
  };

  const addMutation = useMutation({
    mutationFn: async ({ food, grams }: { food: FoodResult; grams: number }) => {
      const ratio = grams / 100;
      await apiRequest("POST", "/api/food-diary", {
        clientId: clientData?.id,
        date: selectedDate,
        mealType: "Eigene Einträge",
        name: food.name,
        amount: `${grams}g`,
        calories: Math.round(food.calories * ratio * 10) / 10,
        protein: Math.round(food.protein * ratio * 10) / 10,
        carbs: Math.round(food.carbs * ratio * 10) / 10,
        fat: Math.round(food.fat * ratio * 10) / 10,
        barcode: food.id.length > 8 ? food.id : undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientData?.id] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Hinzugefügt", "Das Lebensmittel wurde zu deinem Tagebuch hinzugefügt.");
      setSearchQuery("");
      setSearchResults([]);
      setSelectedFood(null);
      setGramInput("100");
    },
    onError: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Fehler", "Lebensmittel konnte nicht hinzugefügt werden.");
    },
  });

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    try {
      const response = await fetch(
        `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
          searchQuery
        )}&search_simple=1&action=process&json=1&page_size=20&lc=de&cc=de`
      );
      const data = await response.json();
      
      const results: FoodResult[] = (data.products || [])
        .filter((p: any) => p.product_name && p.nutriments)
        .map((p: any) => ({
          id: p.code || p._id,
          name: p.product_name,
          brand: p.brands,
          calories: Math.round((p.nutriments["energy-kcal_100g"] || 0) * 10) / 10,
          protein: Math.round((p.nutriments.proteins_100g || 0) * 10) / 10,
          carbs: Math.round((p.nutriments.carbohydrates_100g || 0) * 10) / 10,
          fat: Math.round((p.nutriments.fat_100g || 0) * 10) / 10,
          servingSize: "100g",
        }));
      
      setSearchResults(results);
    } catch (error) {
      console.error("Search error:", error);
      Alert.alert("Fehler", "Suche fehlgeschlagen. Bitte versuche es erneut.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleBarCodeScanned = async ({ data }: { data: string }) => {
    if (scannedCode === data) return;
    setScannedCode(data);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const response = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${data}.json`
      );
      const result = await response.json();

      if (result.status === 1 && result.product) {
        const p = result.product;
        const food: FoodResult = {
          id: data,
          name: p.product_name || "Unbekanntes Produkt",
          brand: p.brands,
          calories: Math.round((p.nutriments?.["energy-kcal_100g"] || 0) * 10) / 10,
          protein: Math.round((p.nutriments?.proteins_100g || 0) * 10) / 10,
          carbs: Math.round((p.nutriments?.carbohydrates_100g || 0) * 10) / 10,
          fat: Math.round((p.nutriments?.fat_100g || 0) * 10) / 10,
          servingSize: "100g",
        };

        setSelectedFood(food);
        // Use trainer's target value if available, otherwise default to 100
        setGramInput(findTrainerTargetGrams(food.name));
        setShowGramModal(true);
      } else {
        Alert.alert("Nicht gefunden", "Dieses Produkt wurde nicht in der Datenbank gefunden.");
        setScannedCode(null);
      }
    } catch (error) {
      Alert.alert("Fehler", "Barcode konnte nicht abgerufen werden.");
      setScannedCode(null);
    }
  };

  const handleSelectFood = (food: FoodResult) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedFood(food);
    // Use trainer's target value if available, otherwise default to 100
    setGramInput(findTrainerTargetGrams(food.name));
    setShowGramModal(true);
  };

  const handleAddWithGrams = () => {
    if (!selectedFood) return;
    const grams = parseFloat(gramInput.replace(",", ".")) || 100;
    addMutation.mutate({ food: selectedFood, grams });
    setShowGramModal(false);
    setScannedCode(null);
  };

  const calculateNutrition = (food: FoodResult, grams: number) => {
    const ratio = grams / 100;
    return {
      calories: (food.calories * ratio).toFixed(1),
      protein: (food.protein * ratio).toFixed(1),
      carbs: (food.carbs * ratio).toFixed(1),
      fat: (food.fat * ratio).toFixed(1),
    };
  };

  const handleQuickAddRecent = (recentFood: NonNullable<typeof recentFoods>[0]) => {
    const food: FoodResult = {
      id: recentFood.id,
      name: recentFood.name,
      calories: recentFood.caloriesPer100g,
      protein: recentFood.proteinPer100g,
      carbs: recentFood.carbsPer100g,
      fat: recentFood.fatPer100g,
      servingSize: "100g",
    };
    setSelectedFood(food);
    setGramInput(String(recentFood.lastGrams));
    setShowGramModal(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const renderFoodItem = ({ item }: { item: FoodResult }) => (
    <Card
      style={[styles.foodCard, isDark ? null : Shadows.card]}
      onPress={() => handleSelectFood(item)}
    >
      <View style={styles.foodCardContent}>
        <View style={styles.foodInfo}>
          <ThemedText style={styles.foodName} numberOfLines={1}>
            {item.name}
          </ThemedText>
          {item.brand ? (
            <ThemedText style={[styles.foodBrand, { color: theme.textSecondary }]}>
              {item.brand}
            </ThemedText>
          ) : null}
          <ThemedText style={[styles.nutritionDetails, { color: theme.textSecondary }]}>
            P: {item.protein}g | K: {item.carbs}g | F: {item.fat}g
          </ThemedText>
        </View>
        <View style={styles.foodNutrition}>
          <ThemedText style={[styles.nutritionText, { color: theme.primary }]}>
            {item.calories} kcal
          </ThemedText>
          <ThemedText style={[styles.nutritionSubtext, { color: theme.textSecondary }]}>
            pro 100g
          </ThemedText>
        </View>
        <Feather name="plus-circle" size={24} color={theme.primary} />
      </View>
    </Card>
  );

  const renderGramModal = () => {
    if (!selectedFood) return null;
    const grams = parseFloat(gramInput.replace(",", ".")) || 0;
    const nutrition = calculateNutrition(selectedFood, grams);

    // Get target value for display
    const targetGrams = selectedFood ? findTrainerTargetGrams(selectedFood.name) : "100";
    
    return (
      <Modal visible={showGramModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.cardBg }]}>
            <ThemedText type="h4" style={styles.modalTitle}>
              Gramm eingeben
            </ThemedText>
            <ThemedText style={[styles.modalFoodName, { color: theme.textSecondary }]}>
              {selectedFood.name}
            </ThemedText>
            {targetGrams !== "100" ? (
              <ThemedText style={[styles.targetLabel, { color: theme.textSecondary }]}>
                Ziel: {targetGrams}g
              </ThemedText>
            ) : null}

            <View style={[styles.gramInputWrapper, { borderColor: theme.border, backgroundColor: theme.backgroundSecondary }]}>
              <RNTextInput
                style={[styles.gramTextInput, { color: theme.text }]}
                value={gramInput}
                onChangeText={setGramInput}
                keyboardType="decimal-pad"
                placeholder={targetGrams}
                placeholderTextColor={theme.textSecondary}
                selectTextOnFocus
              />
              <ThemedText style={[styles.gramUnit, { color: theme.textSecondary }]}>g</ThemedText>
            </View>

            <View style={[styles.nutritionPreview, { backgroundColor: theme.backgroundDefault }]}>
              <View style={styles.nutritionPreviewRow}>
                <ThemedText style={[styles.nutritionLabel, { color: theme.textSecondary }]}>Kalorien</ThemedText>
                <ThemedText style={[styles.nutritionValue, { color: theme.primary }]}>{nutrition.calories} kcal</ThemedText>
              </View>
              <View style={styles.nutritionPreviewRow}>
                <ThemedText style={[styles.nutritionLabel, { color: theme.textSecondary }]}>Protein</ThemedText>
                <ThemedText style={[styles.nutritionValue, { color: theme.success }]}>{nutrition.protein}g</ThemedText>
              </View>
              <View style={styles.nutritionPreviewRow}>
                <ThemedText style={[styles.nutritionLabel, { color: theme.textSecondary }]}>Kohlenhydrate</ThemedText>
                <ThemedText style={[styles.nutritionValue, { color: theme.warning }]}>{nutrition.carbs}g</ThemedText>
              </View>
              <View style={styles.nutritionPreviewRow}>
                <ThemedText style={[styles.nutritionLabel, { color: theme.textSecondary }]}>Fett</ThemedText>
                <ThemedText style={[styles.nutritionValue, { color: theme.error }]}>{nutrition.fat}g</ThemedText>
              </View>
            </View>

            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalButton, { borderColor: theme.border }]}
                onPress={() => {
                  setShowGramModal(false);
                  setScannedCode(null);
                }}
              >
                <ThemedText>Abbrechen</ThemedText>
              </Pressable>
              <Button onPress={handleAddWithGrams} style={styles.modalSaveButton}>
                Hinzufügen
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  if (mode === "scan") {
    if (!permission) {
      return <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]} />;
    }

    if (!permission.granted) {
      return (
        <View style={[styles.container, styles.centered, { backgroundColor: theme.backgroundRoot }]}>
          <Feather name="camera-off" size={48} color={theme.textSecondary} />
          <ThemedText style={styles.permissionTitle}>Kamera-Zugriff benötigt</ThemedText>
          <ThemedText style={[styles.permissionText, { color: theme.textSecondary }]}>
            Um Barcodes zu scannen, benötigen wir Zugriff auf deine Kamera.
          </ThemedText>
          <Button onPress={requestPermission} style={styles.permissionButton}>
            Kamera aktivieren
          </Button>
          <Pressable onPress={() => setMode("search")} style={styles.backToSearch}>
            <ThemedText style={{ color: theme.primary }}>Zurück zur Suche</ThemedText>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.scanContainer}>
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          barcodeScannerSettings={{
            barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"],
          }}
          onBarcodeScanned={scannedCode ? undefined : handleBarCodeScanned}
          enableTorch={torchOn}
        />
        <View style={styles.scanOverlay}>
          <View style={[styles.scanFrame, { borderColor: theme.primary }]} />
          <ThemedText style={styles.scanText}>
            Richte die Kamera auf einen Barcode
          </ThemedText>
        </View>
        <Pressable
          style={[styles.closeButton, { top: insets.top + Spacing.lg }]}
          onPress={() => {
            setMode("search");
            setTorchOn(false);
          }}
        >
          <Feather name="x" size={24} color="#fff" />
        </Pressable>
        <Pressable
          style={[styles.torchButton, { top: insets.top + Spacing.lg, backgroundColor: torchOn ? theme.primary : "rgba(0,0,0,0.5)" }]}
          onPress={() => {
            setTorchOn(!torchOn);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }}
        >
          <Feather name={torchOn ? "zap" : "zap-off"} size={24} color="#fff" />
        </Pressable>
        {renderGramModal()}
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <View
        style={[
          styles.searchContainer,
          {
            paddingTop: headerHeight + Spacing.lg,
            backgroundColor: theme.backgroundRoot,
          },
        ]}
      >
        <View style={styles.modeToggle}>
          <Pressable
            style={[
              styles.modeButton,
              mode === "search" && { backgroundColor: theme.primary },
            ]}
            onPress={() => setMode("search")}
          >
            <Feather
              name="search"
              size={18}
              color={mode === "search" ? "#fff" : theme.textSecondary}
            />
            <ThemedText
              style={[
                styles.modeButtonText,
                { color: mode === "search" ? "#fff" : theme.textSecondary },
              ]}
            >
              Suchen
            </ThemedText>
          </Pressable>
          <Pressable
            style={[
              styles.modeButton,
              mode === "scan" && { backgroundColor: theme.primary },
            ]}
            onPress={() => setMode("scan")}
          >
            <Feather
              name="camera"
              size={18}
              color={mode === "scan" ? "#fff" : theme.textSecondary}
            />
            <ThemedText
              style={[
                styles.modeButtonText,
                { color: mode === "scan" ? "#fff" : theme.textSecondary },
              ]}
            >
              Scannen
            </ThemedText>
          </Pressable>
        </View>

        <View style={[styles.searchInputContainer, { backgroundColor: theme.backgroundDefault }]}>
          <Feather name="search" size={20} color={theme.textSecondary} />
          <RNTextInput
            style={[styles.searchInput, { color: theme.text }]}
            placeholder="Lebensmittel suchen..."
            placeholderTextColor={theme.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          {searchQuery.length > 0 ? (
            <Pressable onPress={() => setSearchQuery("")}>
              <Feather name="x" size={20} color={theme.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        <Button onPress={handleSearch} disabled={isSearching} style={styles.searchButton}>
          {isSearching ? "Suche läuft..." : "Suchen"}
        </Button>
      </View>

      <FlatList
        data={searchResults}
        renderItem={renderFoodItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.resultsList,
          { paddingBottom: tabBarHeight + Spacing.xl },
        ]}
        ListHeaderComponent={
          !searchQuery && searchResults.length === 0 && recentFoods && recentFoods.length > 0 ? (
            <View style={styles.recentSection}>
              <ThemedText style={[styles.recentTitle, { color: theme.textSecondary }]}>
                Zuletzt verwendet
              </ThemedText>
              {recentFoods.map((food) => (
                <Card
                  key={food.id}
                  style={[styles.recentFoodCard, isDark ? null : Shadows.card]}
                  onPress={() => handleQuickAddRecent(food)}
                >
                  <View style={styles.recentFoodContent}>
                    <View style={styles.recentFoodInfo}>
                      <ThemedText style={styles.recentFoodName} numberOfLines={1}>
                        {food.name}
                      </ThemedText>
                      <ThemedText style={[styles.recentFoodMeta, { color: theme.textSecondary }]}>
                        {food.lastAmount} · {food.caloriesPer100g} kcal/100g
                      </ThemedText>
                    </View>
                    <Feather name="plus-circle" size={22} color={theme.primary} />
                  </View>
                </Card>
              ))}
            </View>
          ) : null
        }
        ListEmptyComponent={
          searchQuery && !isSearching ? (
            <View style={styles.emptyResults}>
              <Feather name="search" size={48} color={theme.textSecondary} />
              <ThemedText style={[styles.emptyText, { color: theme.textSecondary }]}>
                Keine Ergebnisse gefunden
              </ThemedText>
            </View>
          ) : null
        }
      />
      {renderGramModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.xl,
  },
  searchContainer: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  modeToggle: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: BorderRadius.full,
    padding: 4,
    marginBottom: Spacing.lg,
  },
  modeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    gap: Spacing.xs,
  },
  modeButtonText: {
    fontWeight: "600",
    fontSize: 14,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    height: 48,
    marginBottom: Spacing.md,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    marginLeft: Spacing.sm,
  },
  searchButton: {
    marginBottom: 0,
  },
  resultsList: {
    paddingHorizontal: Spacing.lg,
  },
  foodCard: {
    marginBottom: Spacing.md,
  },
  foodCardContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  foodInfo: {
    flex: 1,
  },
  foodName: {
    fontSize: 15,
    fontWeight: "600",
  },
  foodBrand: {
    fontSize: 13,
    marginTop: 2,
  },
  nutritionDetails: {
    fontSize: 11,
    marginTop: 4,
  },
  foodNutrition: {
    alignItems: "flex-end",
    marginRight: Spacing.md,
  },
  nutritionText: {
    fontSize: 14,
    fontWeight: "600",
  },
  nutritionSubtext: {
    fontSize: 10,
  },
  emptyResults: {
    alignItems: "center",
    paddingTop: Spacing["4xl"],
  },
  emptyText: {
    marginTop: Spacing.lg,
    textAlign: "center",
  },
  scanContainer: {
    flex: 1,
    backgroundColor: "#000",
  },
  scanOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  scanFrame: {
    width: 250,
    height: 150,
    borderWidth: 3,
    borderRadius: BorderRadius.md,
    backgroundColor: "transparent",
  },
  scanText: {
    color: "#fff",
    marginTop: Spacing.xl,
    fontSize: 16,
  },
  closeButton: {
    position: "absolute",
    left: Spacing.lg,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  torchButton: {
    position: "absolute",
    right: Spacing.lg,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: "600",
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  permissionText: {
    textAlign: "center",
    marginBottom: Spacing.xl,
  },
  permissionButton: {
    paddingHorizontal: Spacing["3xl"],
  },
  backToSearch: {
    marginTop: Spacing.xl,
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
    marginBottom: Spacing.sm,
  },
  modalFoodName: {
    textAlign: "center",
    marginBottom: Spacing.xl,
  },
  gramInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.lg,
    height: 56,
    marginBottom: Spacing.lg,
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
  nutritionPreview: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
  },
  nutritionPreviewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: Spacing.xs,
  },
  nutritionLabel: {
    fontSize: 14,
  },
  nutritionValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  modalButtons: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  modalButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
  },
  modalSaveButton: {
    flex: 1,
  },
  targetLabel: {
    fontSize: 13,
    marginTop: -Spacing.xs,
    marginBottom: Spacing.sm,
  },
  recentSection: {
    paddingTop: Spacing.md,
  },
  recentTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: Spacing.md,
  },
  recentFoodCard: {
    marginBottom: Spacing.sm,
  },
  recentFoodContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  recentFoodInfo: {
    flex: 1,
  },
  recentFoodName: {
    fontSize: 14,
    fontWeight: "600",
  },
  recentFoodMeta: {
    fontSize: 12,
    marginTop: 2,
  },
});
