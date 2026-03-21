import React, { useState } from "react";
import { View, StyleSheet, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { ThemedText } from "@/components/ThemedText";
import { TextInput } from "@/components/TextInput";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { WeightChart } from "@/components/WeightChart";
import { useTheme } from "@/hooks/useTheme";
import { apiRequest } from "@/lib/query-client";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";

type ParamList = {
  UploadBodyComposition: { clientId: string };
};

interface BodyComposition {
  id: string;
  weight: number;
  bodyFatPercentage: number | null;
  muscleMass: number | null;
  waterPercentage: number | null;
  bmi: number | null;
  measuredAt: string;
}

export default function UploadBodyCompositionScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme, isDark } = useTheme();
  const route = useRoute<RouteProp<ParamList, "UploadBodyComposition">>();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { clientId } = route.params;

  const [weight, setWeight] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [muscleMass, setMuscleMass] = useState("");
  const [waterPercentage, setWaterPercentage] = useState("");
  const [bmi, setBmi] = useState("");
  const [selectedFile, setSelectedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: bodyCompositions } = useQuery<BodyComposition[]>({
    queryKey: ["/api/clients", clientId, "body-compositions"],
    enabled: !!clientId,
  });

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedFile(result.assets[0]);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (error) {
      Alert.alert("Fehler", "Dokument konnte nicht ausgewählt werden.");
    }
  };

  const handleSubmit = async () => {
    if (!weight.trim()) {
      Alert.alert("Fehler", "Bitte gib mindestens das Gewicht ein.");
      return;
    }

    setIsSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      await apiRequest("POST", "/api/body-compositions", {
        clientId,
        weight: parseFloat(weight.replace(",", ".")),
        bodyFatPercentage: bodyFat ? parseFloat(bodyFat.replace(",", ".")) : undefined,
        muscleMass: muscleMass ? parseFloat(muscleMass.replace(",", ".")) : undefined,
        waterPercentage: waterPercentage ? parseFloat(waterPercentage.replace(",", ".")) : undefined,
        bmi: bmi ? parseFloat(bmi.replace(",", ".")) : undefined,
        measuredAt: new Date().toISOString(),
      });

      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId] });
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId, "body-compositions"] });
      
      setWeight("");
      setBodyFat("");
      setMuscleMass("");
      setWaterPercentage("");
      setBmi("");
      
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Erfolg", "Körperanalyse wurde gespeichert.");
    } catch (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Fehler", "Speichern fehlgeschlagen. Bitte versuche es erneut.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const weightChartData = (bodyCompositions || [])
    .filter((bc) => bc.weight != null)
    .map((bc) => ({
      date: bc.measuredAt,
      weight: bc.weight,
      source: "trainer" as const,
    }));

  // Muscle mass data for trainer measurements (in %)
  const muscleChartData = (bodyCompositions || [])
    .filter((bc) => bc.muscleMass != null)
    .map((bc) => ({
      date: bc.measuredAt,
      muscleMass: bc.muscleMass as number,
    }));

  const latestBodyComp = bodyCompositions?.[0];

  return (
    <KeyboardAwareScrollViewCompat
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: headerHeight + Spacing.xl,
          paddingBottom: insets.bottom + Spacing["3xl"],
        },
      ]}
    >
      {latestBodyComp ? (
        <>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Aktuelle Werte
          </ThemedText>
          <Card style={[styles.currentValuesCard, isDark ? undefined : Shadows.card]}>
            <View style={styles.bodyStats}>
              <View style={styles.bodyStat}>
                <ThemedText style={[styles.bodyValue, { color: theme.primary }]}>
                  {latestBodyComp.weight?.toFixed(1) || "-"} kg
                </ThemedText>
                <ThemedText style={[styles.bodyLabel, { color: theme.textSecondary }]}>
                  Gewicht
                </ThemedText>
              </View>
              <View style={[styles.bodyDivider, { backgroundColor: theme.border }]} />
              <View style={styles.bodyStat}>
                <ThemedText style={[styles.bodyValue, { color: theme.error }]}>
                  {latestBodyComp.bodyFatPercentage?.toFixed(1) || "-"}%
                </ThemedText>
                <ThemedText style={[styles.bodyLabel, { color: theme.textSecondary }]}>
                  Körperfett
                </ThemedText>
              </View>
              <View style={[styles.bodyDivider, { backgroundColor: theme.border }]} />
              <View style={styles.bodyStat}>
                <ThemedText style={[styles.bodyValue, { color: theme.success }]}>
                  {latestBodyComp.muscleMass?.toFixed(1) || "-"} kg
                </ThemedText>
                <ThemedText style={[styles.bodyLabel, { color: theme.textSecondary }]}>
                  Muskelmasse
                </ThemedText>
              </View>
            </View>
            <ThemedText style={[styles.measureDate, { color: theme.textSecondary }]}>
              Messung vom {new Date(latestBodyComp.measuredAt).toLocaleDateString("de-DE", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </ThemedText>
          </Card>

          <ThemedText type="h4" style={styles.sectionTitle}>
            Gewichtsverlauf
          </ThemedText>
          <Card style={[styles.chartCard, isDark ? undefined : Shadows.card]}>
            <WeightChart data={weightChartData} muscleData={muscleChartData} height={200} />
          </Card>
        </>
      ) : null}

      <ThemedText type="h4" style={styles.sectionTitle}>
        Neue Messung eintragen
      </ThemedText>

      <TextInput
        label="Gewicht (kg) *"
        placeholder="z.B. 75,5"
        value={weight}
        onChangeText={setWeight}
        keyboardType="numbers-and-punctuation"
        icon="activity"
      />

      <TextInput
        label="Körperfett (%)"
        placeholder="z.B. 18,5"
        value={bodyFat}
        onChangeText={setBodyFat}
        keyboardType="numbers-and-punctuation"
        icon="percent"
      />

      <TextInput
        label="Muskelmasse (kg)"
        placeholder="z.B. 35,2"
        value={muscleMass}
        onChangeText={setMuscleMass}
        keyboardType="numbers-and-punctuation"
        icon="trending-up"
      />

      <TextInput
        label="Wasseranteil (%)"
        placeholder="z.B. 55,0"
        value={waterPercentage}
        onChangeText={setWaterPercentage}
        keyboardType="numbers-and-punctuation"
        icon="droplet"
      />

      <TextInput
        label="BMI"
        placeholder="z.B. 24,5"
        value={bmi}
        onChangeText={setBmi}
        keyboardType="numbers-and-punctuation"
        icon="user"
      />

      <ThemedText type="h4" style={styles.sectionTitle}>
        PDF-Bericht (optional)
      </ThemedText>

      <Card
        style={[
          styles.uploadCard,
          { borderColor: selectedFile ? theme.primary : theme.border },
          isDark ? undefined : Shadows.card,
        ]}
        onPress={handlePickDocument}
      >
        <View style={styles.uploadContent}>
          <Feather
            name={selectedFile ? "check-circle" : "file-plus"}
            size={24}
            color={theme.primary}
          />
          <ThemedText style={styles.uploadText}>
            {selectedFile ? selectedFile.name : "PDF hinzufügen"}
          </ThemedText>
        </View>
      </Card>

      <Button
        onPress={handleSubmit}
        disabled={!weight.trim() || isSubmitting}
        style={styles.submitButton}
      >
        {isSubmitting ? "Wird gespeichert..." : "Messung speichern"}
      </Button>

      {bodyCompositions && bodyCompositions.length > 0 ? (
        <>
          <ThemedText type="h4" style={[styles.sectionTitle, { marginTop: Spacing["2xl"] }]}>
            Messungshistorie
          </ThemedText>
          {bodyCompositions.map((bc, index) => (
            <Card key={bc.id} style={[styles.historyCard, isDark ? undefined : Shadows.card]}>
              <View style={styles.historyHeader}>
                <ThemedText style={styles.historyDate}>
                  {new Date(bc.measuredAt).toLocaleDateString("de-DE", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </ThemedText>
                {index === 0 ? (
                  <View style={[styles.latestBadge, { backgroundColor: theme.primary }]}>
                    <ThemedText style={styles.latestBadgeText}>Aktuell</ThemedText>
                  </View>
                ) : null}
              </View>
              <View style={styles.historyValues}>
                <View style={styles.historyValue}>
                  <ThemedText style={[styles.historyValueNum, { color: theme.primary }]}>
                    {bc.weight?.toFixed(1) || "-"}
                  </ThemedText>
                  <ThemedText style={[styles.historyValueLabel, { color: theme.textSecondary }]}>
                    kg
                  </ThemedText>
                </View>
                <View style={styles.historyValue}>
                  <ThemedText style={[styles.historyValueNum, { color: theme.error }]}>
                    {bc.bodyFatPercentage?.toFixed(1) || "-"}
                  </ThemedText>
                  <ThemedText style={[styles.historyValueLabel, { color: theme.textSecondary }]}>
                    % Fett
                  </ThemedText>
                </View>
                <View style={styles.historyValue}>
                  <ThemedText style={[styles.historyValueNum, { color: theme.success }]}>
                    {bc.muscleMass?.toFixed(1) || "-"}
                  </ThemedText>
                  <ThemedText style={[styles.historyValueLabel, { color: theme.textSecondary }]}>
                    kg Muskel
                  </ThemedText>
                </View>
              </View>
            </Card>
          ))}
        </>
      ) : null}
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.xl,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  currentValuesCard: {
    marginBottom: Spacing.xl,
  },
  bodyStats: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  bodyStat: {
    alignItems: "center",
    flex: 1,
  },
  bodyValue: {
    fontSize: 20,
    fontWeight: "700",
  },
  bodyLabel: {
    fontSize: 12,
    marginTop: 4,
  },
  bodyDivider: {
    width: 1,
    height: 40,
  },
  measureDate: {
    fontSize: 12,
    textAlign: "center",
    marginTop: Spacing.lg,
  },
  chartCard: {
    marginBottom: Spacing.xl,
  },
  uploadCard: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    marginBottom: Spacing.xl,
  },
  uploadContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  uploadText: {
    fontSize: 15,
  },
  submitButton: {
    marginTop: Spacing.md,
  },
  historyCard: {
    marginBottom: Spacing.md,
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  historyDate: {
    fontSize: 14,
    fontWeight: "600",
  },
  latestBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
  },
  latestBadgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "600",
  },
  historyValues: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  historyValue: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
  historyValueNum: {
    fontSize: 18,
    fontWeight: "700",
  },
  historyValueLabel: {
    fontSize: 12,
  },
});
