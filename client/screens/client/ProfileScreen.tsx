import React, { useState } from "react";
import { View, StyleSheet, Image, Pressable, Alert, Platform, Modal, TextInput as RNTextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { ThemedText } from "@/components/ThemedText";
import { Card } from "@/components/Card";
import { AppointmentCard } from "@/components/AppointmentCard";
import { ProgressRing } from "@/components/ProgressRing";
import { WeightChart } from "@/components/WeightChart";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { getApiUrl, apiRequest } from "@/lib/query-client";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";

const defaultLogo = require("../../../assets/images/default-trainer-logo.png");

interface ProfileData {
  weeklyCaloriesAvg: number;
  weeklyProteinAvg: number;
  targetCalories: number;
  targetProtein: number;
  adherencePercentage: number;
  nextAppointment?: {
    id: string;
    title: string;
    startTime: string;
    location?: string;
  };
  bodyComposition?: {
    weight: number;
    bodyFatPercentage: number;
    muscleMass: number;
    measuredAt: string;
  };
}

interface BodyComposition {
  id: string;
  weight: number;
  bodyFatPercentage: number | null;
  muscleMass: number | null;
  waterPercentage: number | null;
  bmi: number | null;
  measuredAt: string;
  source: string | null;
}

const INLINE_CAL_WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const INLINE_CAL_MONTHS = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

function getCalMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1);
  let startDow = firstDay.getDay();
  startDow = startDow === 0 ? 6 : startDow - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();
  const cells: { day: number; inMonth: boolean; date: Date }[] = [];
  for (let i = startDow - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    cells.push({ day: d, inMonth: false, date: new Date(year, month - 1, d) });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, inMonth: true, date: new Date(year, month, d) });
  }
  const remaining = 7 - (cells.length % 7);
  if (remaining < 7) {
    for (let d = 1; d <= remaining; d++) {
      cells.push({ day: d, inMonth: false, date: new Date(year, month + 1, d) });
    }
  }
  return cells;
}

function InlineCalendar({
  value,
  onChange,
  maximumDate,
  theme,
  isDark,
}: {
  value: Date;
  onChange: (d: Date) => void;
  maximumDate?: Date;
  theme: any;
  isDark: boolean;
}) {
  const [viewYear, setViewYear] = React.useState(value.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(value.getMonth());
  const cells = React.useMemo(() => getCalMonthDays(viewYear, viewMonth), [viewYear, viewMonth]);

  const goPrev = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(viewYear - 1); }
    else setViewMonth(viewMonth - 1);
  };
  const goNext = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(viewYear + 1); }
    else setViewMonth(viewMonth + 1);
  };

  const isSame = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const today = new Date();

  return (
    <View style={{ paddingVertical: Spacing.sm }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: Spacing.sm, marginBottom: Spacing.sm }}>
        <Pressable onPress={goPrev} hitSlop={12} style={{ padding: Spacing.xs }}>
          <Feather name="chevron-left" size={22} color={theme.primary} />
        </Pressable>
        <ThemedText style={{ fontSize: 16, fontWeight: "600" }}>
          {INLINE_CAL_MONTHS[viewMonth]} {viewYear}
        </ThemedText>
        <Pressable onPress={goNext} hitSlop={12} style={{ padding: Spacing.xs }}>
          <Feather name="chevron-right" size={22} color={theme.primary} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", paddingHorizontal: 4 }}>
        {INLINE_CAL_WEEKDAYS.map((wd) => (
          <View key={wd} style={{ flex: 1, alignItems: "center", paddingVertical: 2 }}>
            <ThemedText style={{ fontSize: 11, fontWeight: "600", color: theme.textSecondary }}>{wd}</ThemedText>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 4 }}>
        {cells.map((cell, idx) => {
          const selected = cell.inMonth && isSame(cell.date, value);
          const isToday = cell.inMonth && isSame(cell.date, today);
          const disabled = !cell.inMonth || (maximumDate ? cell.date > maximumDate : false);
          return (
            <Pressable
              key={idx}
              style={{
                width: "14.285%",
                aspectRatio: 1,
                alignItems: "center",
                justifyContent: "center",
                ...(selected ? { backgroundColor: theme.primary, borderRadius: 999 } : {}),
                ...(isToday && !selected ? { borderWidth: 1.5, borderColor: theme.primary, borderRadius: 999 } : {}),
              }}
              onPress={() => { if (!disabled) onChange(cell.date); }}
              disabled={disabled}
            >
              <ThemedText
                style={{
                  fontSize: 14,
                  ...(selected ? { color: "#fff", fontWeight: "700" } : {}),
                  ...(disabled ? { opacity: 0.3 } : {}),
                  ...(isToday && !selected ? { color: theme.primary, fontWeight: "600" } : {}),
                }}
              >
                {cell.day}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function ClientProfileScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { theme, isDark } = useTheme();
  const { clientData, logout } = useAuth();
  const queryClient = useQueryClient();
  
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [weightInput, setWeightInput] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const { data: profile, isLoading } = useQuery<ProfileData>({
    queryKey: ["/api/clients", clientData?.id, "profile"],
    enabled: !!clientData?.id,
  });

  const { data: bodyCompositions, refetch: refetchBodyComps } = useQuery<BodyComposition[]>({
    queryKey: ["/api/clients", clientData?.id, "body-compositions"],
    enabled: !!clientData?.id,
  });

  const addWeightMutation = useMutation({
    mutationFn: async (data: { weight: string; measuredAt: string }) => {
      return apiRequest("POST", `/api/clients/${clientData?.id}/weight`, data);
    },
    onSuccess: () => {
      refetchBodyComps();
      setShowWeightModal(false);
      setWeightInput("");
      setSelectedDate(new Date());
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    onError: () => {
      Alert.alert("Fehler", "Gewicht konnte nicht gespeichert werden.");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });

  const deleteWeightMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/clients/${clientData?.id}/weight/${id}`);
    },
    onSuccess: () => {
      refetchBodyComps();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    onError: () => {
      Alert.alert("Fehler", "Gewicht konnte nicht gelöscht werden.");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });

  const handleAddWeight = () => {
    const weight = parseFloat(weightInput.replace(",", "."));
    if (isNaN(weight) || weight <= 0) {
      Alert.alert("Fehler", "Bitte gib ein gültiges Gewicht ein.");
      return;
    }
    addWeightMutation.mutate({
      weight: weight.toFixed(1),
      measuredAt: selectedDate.toISOString(),
    });
  };

  const handleDeleteWeight = (id: string) => {
    Alert.alert(
      "Gewicht löschen",
      "Möchtest du diesen Eintrag wirklich löschen?",
      [
        { text: "Abbrechen", style: "cancel" },
        {
          text: "Löschen",
          style: "destructive",
          onPress: () => deleteWeightMutation.mutate(id),
        },
      ]
    );
  };

  const handleLogout = () => {
    if (Platform.OS === "web") {
      setShowLogoutModal(true);
    } else {
      Alert.alert(
        "Abmelden",
        "Möchtest du dich wirklich abmelden?",
        [
          { text: "Abbrechen", style: "cancel" },
          {
            text: "Abmelden",
            style: "destructive",
            onPress: () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              logout();
            },
          },
        ]
      );
    }
  };

  const confirmLogout = () => {
    setShowLogoutModal(false);
    logout();
  };

  const handleExportCSV = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const exportUrl = `${getApiUrl()}/api/clients/${clientData?.id}/food-diary/export`;
      
      if (Platform.OS === "web") {
        window.open(exportUrl, "_blank");
      } else {
        await WebBrowser.openBrowserAsync(exportUrl);
      }
    } catch (error) {
      Alert.alert("Fehler", "Export konnte nicht gestartet werden.");
    }
  };

  const formatAppointmentDate = (dateString: string) => {
    const date = new Date(dateString);
    const day = date.getDate();
    const months = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
    return `${day} ${months[date.getMonth()]}`;
  };

  const formatAppointmentTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  };

  const weightChartData = (bodyCompositions || [])
    .filter((bc) => bc.weight != null)
    .map((bc) => ({
      date: bc.measuredAt,
      weight: bc.weight,
      source: (bc.source === "client" ? "health" : "trainer") as "trainer" | "health",
    }));

  // Muscle mass data from trainer measurements only (in %)
  const muscleChartData = (bodyCompositions || [])
    .filter((bc) => bc.source === "trainer" && bc.muscleMass != null)
    .map((bc) => ({
      date: bc.measuredAt,
      muscleMass: bc.muscleMass as number,
    }));

  const clientWeightEntries = (bodyCompositions || []).filter(
    (bc) => bc.source === "client" && bc.weight != null
  );

  const latestBodyComp = bodyCompositions?.[0];

  if (isLoading) {
    return <LoadingScreen message="Lade Profil..." />;
  }

  return (
    <KeyboardAwareScrollViewCompat
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: headerHeight + Spacing.xl,
          paddingBottom: tabBarHeight + Spacing.xl,
        },
      ]}
    >
      <View style={styles.header}>
        <Image
          source={clientData?.trainerLogo ? { uri: clientData.trainerLogo } : defaultLogo}
          style={styles.trainerLogo}
        />
        <ThemedText type="h2">{clientData?.name}</ThemedText>
        <ThemedText style={[styles.trainerName, { color: theme.textSecondary }]}>
          Betreut von {clientData?.trainerName || "deinem Trainer"}
        </ThemedText>
      </View>

      {profile?.nextAppointment ? (
        <>
          <ThemedText type="h4" style={styles.sectionTitle}>
            Nächster Termin
          </ThemedText>
          <AppointmentCard
            title={profile.nextAppointment.title}
            date={formatAppointmentDate(profile.nextAppointment.startTime)}
            time={formatAppointmentTime(profile.nextAppointment.startTime)}
            location={profile.nextAppointment.location}
            isNext
          />
        </>
      ) : null}

      <ThemedText type="h4" style={styles.sectionTitle}>
        Wochenübersicht
      </ThemedText>
      <Card
        style={[styles.weekCard, isDark ? undefined : Shadows.card]}
      >
        <View style={styles.weekStats}>
          <View style={styles.weekStat}>
            <ProgressRing
              progress={(profile?.weeklyCaloriesAvg || 0) / (profile?.targetCalories || 2000)}
              size={80}
              strokeWidth={8}
              color={theme.primary}
              value={`${Math.round(profile?.weeklyCaloriesAvg || 0)}`}
              label="kcal/Tag"
            />
          </View>
          <View style={styles.weekStat}>
            <ProgressRing
              progress={(profile?.weeklyProteinAvg || 0) / (profile?.targetProtein || 150)}
              size={80}
              strokeWidth={8}
              color={theme.success}
              value={`${Math.round(profile?.weeklyProteinAvg || 0)}g`}
              label="Protein/Tag"
              delay={200}
            />
          </View>
          <View style={styles.weekStat}>
            <ProgressRing
              progress={(profile?.adherencePercentage || 0) / 100}
              size={80}
              strokeWidth={8}
              color={theme.warning}
              value={`${Math.round(profile?.adherencePercentage || 0)}%`}
              label="Einhaltung"
              delay={400}
            />
          </View>
        </View>
      </Card>

      <ThemedText type="h4" style={styles.sectionTitle}>
        Körperdaten
      </ThemedText>
      <Card style={[styles.bodyCard, isDark ? undefined : Shadows.card]}>
        {latestBodyComp ? (
          <>
            <ThemedText style={[styles.bodyDate, { color: theme.textSecondary }]}>
              Letzte Messung: {new Date(latestBodyComp.measuredAt).toLocaleDateString("de-DE", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </ThemedText>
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

            {latestBodyComp.waterPercentage != null || latestBodyComp.bmi != null ? (
              <View style={[styles.additionalStats, { borderTopColor: theme.border }]}>
                {latestBodyComp.waterPercentage != null ? (
                  <View style={styles.additionalStat}>
                    <ThemedText style={[styles.additionalValue, { color: theme.primary }]}>
                      {latestBodyComp.waterPercentage.toFixed(1)}%
                    </ThemedText>
                    <ThemedText style={[styles.additionalLabel, { color: theme.textSecondary }]}>
                      Wasseranteil
                    </ThemedText>
                  </View>
                ) : null}
                {latestBodyComp.bmi != null ? (
                  <View style={styles.additionalStat}>
                    <ThemedText style={[styles.additionalValue, { color: theme.textSecondary }]}>
                      {latestBodyComp.bmi.toFixed(1)}
                    </ThemedText>
                    <ThemedText style={[styles.additionalLabel, { color: theme.textSecondary }]}>
                      BMI
                    </ThemedText>
                  </View>
                ) : null}
              </View>
            ) : null}
          </>
        ) : (
          <ThemedText style={[styles.noDataText, { color: theme.textSecondary }]}>
            Noch keine Körperdaten vorhanden
          </ThemedText>
        )}
      </Card>

      <ThemedText type="h4" style={styles.sectionTitle}>
        Gewichtsverlauf
      </ThemedText>
      <Card style={[styles.chartCard, isDark ? undefined : Shadows.card]}>
        <WeightChart data={weightChartData} muscleData={muscleChartData} height={200} />
      </Card>

      <ThemedText type="h4" style={styles.sectionTitle}>
        Eigene Gewichtsmessungen
      </ThemedText>
      <Pressable
        style={[styles.addWeightButton, { backgroundColor: theme.primary }]}
        onPress={() => {
          setShowWeightModal(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }}
      >
        <Feather name="plus" size={18} color="#FFFFFF" />
        <ThemedText style={styles.addWeightButtonText}>
          Gewicht eintragen
        </ThemedText>
      </Pressable>

      {clientWeightEntries.length > 0 ? (
        <View style={styles.weightListContainer}>
          {clientWeightEntries.map((entry) => (
            <View
              key={entry.id}
              style={[styles.weightEntry, { backgroundColor: theme.backgroundDefault }]}
            >
              <View style={styles.weightEntryInfo}>
                <ThemedText style={styles.weightEntryValue}>
                  {entry.weight.toFixed(1).replace(".", ",")} kg
                </ThemedText>
                <ThemedText style={[styles.weightEntryDate, { color: theme.textSecondary }]}>
                  {new Date(entry.measuredAt).toLocaleDateString("de-DE", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </ThemedText>
              </View>
              <Pressable
                style={styles.deleteButton}
                onPress={() => handleDeleteWeight(entry.id)}
              >
                <Feather name="trash-2" size={18} color={theme.error} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      <Modal
        visible={showWeightModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowWeightModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowWeightModal(false)}
        >
          <Pressable
            style={[styles.modalContent, { backgroundColor: theme.backgroundSecondary }]}
            onPress={(e) => e.stopPropagation()}
          >
            <ThemedText type="h3" style={styles.modalTitle}>
              Gewicht eintragen
            </ThemedText>

            <View style={styles.inputGroup}>
              <ThemedText style={styles.inputLabel}>Gewicht (kg)</ThemedText>
              <RNTextInput
                style={[
                  styles.weightInput,
                  {
                    backgroundColor: theme.backgroundTertiary,
                    color: theme.text,
                  },
                ]}
                placeholder="z.B. 75,5"
                placeholderTextColor={theme.textSecondary}
                value={weightInput}
                onChangeText={setWeightInput}
                keyboardType="numbers-and-punctuation"
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={styles.inputLabel}>Datum</ThemedText>
              <Pressable
                style={[
                  styles.dateButton,
                  { backgroundColor: theme.backgroundTertiary },
                ]}
                onPress={() => setShowDatePicker(true)}
              >
                <ThemedText>
                  {selectedDate.toLocaleDateString("de-DE", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </ThemedText>
                <Feather name="calendar" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            {showDatePicker ? (
              <InlineCalendar
                value={selectedDate}
                onChange={(date) => setSelectedDate(date)}
                maximumDate={new Date()}
                theme={theme}
                isDark={isDark}
              />
            ) : null}

            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalButton, styles.cancelButton, { borderColor: theme.border }]}
                onPress={() => setShowWeightModal(false)}
              >
                <ThemedText>Abbrechen</ThemedText>
              </Pressable>
              <Pressable
                style={[styles.modalButton, styles.saveButton, { backgroundColor: theme.primary }]}
                onPress={handleAddWeight}
                disabled={addWeightMutation.isPending}
              >
                <ThemedText style={{ color: "#FFFFFF" }}>
                  {addWeightMutation.isPending ? "Speichern..." : "Speichern"}
                </ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <ThemedText type="h4" style={styles.sectionTitle}>
        Daten exportieren
      </ThemedText>
      <Pressable
        style={[styles.exportButton, { backgroundColor: theme.primary }]}
        onPress={handleExportCSV}
      >
        <Feather name="download" size={18} color="#FFFFFF" />
        <ThemedText style={styles.exportButtonText}>
          Ernährungstagebuch als CSV exportieren
        </ThemedText>
      </Pressable>

      <Pressable
        style={[styles.logoutButton, { borderColor: theme.error }]}
        onPress={handleLogout}
      >
        <Feather name="log-out" size={18} color={theme.error} />
        <ThemedText style={[styles.logoutText, { color: theme.error }]}>
          Abmelden
        </ThemedText>
      </Pressable>

      <Pressable
        style={styles.impressumLink}
        onPress={() => navigation.navigate("Impressum")}
      >
        <ThemedText style={[styles.impressumText, { color: theme.textSecondary }]}>
          Impressum
        </ThemedText>
      </Pressable>

      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowLogoutModal(false)}
        >
          <Pressable
            style={[styles.modalContent, { backgroundColor: theme.backgroundSecondary }]}
            onPress={(e) => e.stopPropagation()}
          >
            <ThemedText type="h3" style={styles.modalTitle}>
              Abmelden
            </ThemedText>
            <ThemedText style={[styles.logoutModalText, { color: theme.textSecondary }]}>
              Möchtest du dich wirklich abmelden?
            </ThemedText>
            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalButton, styles.cancelButton, { borderColor: theme.border }]}
                onPress={() => setShowLogoutModal(false)}
              >
                <ThemedText>Abbrechen</ThemedText>
              </Pressable>
              <Pressable
                style={[styles.modalButton, { backgroundColor: theme.error }]}
                onPress={confirmLogout}
              >
                <ThemedText style={{ color: "#FFFFFF" }}>Abmelden</ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  header: {
    alignItems: "center",
    marginBottom: Spacing["2xl"],
  },
  trainerLogo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginBottom: Spacing.md,
  },
  trainerName: {
    marginTop: 4,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  weekCard: {
    marginBottom: Spacing.xl,
  },
  weekStats: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  weekStat: {
    alignItems: "center",
  },
  bodyCard: {
    marginBottom: Spacing.xl,
  },
  bodyDate: {
    fontSize: 13,
    marginBottom: Spacing.lg,
    textAlign: "center",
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
  additionalStats: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
  },
  additionalStat: {
    alignItems: "center",
    flex: 1,
  },
  additionalValue: {
    fontSize: 18,
    fontWeight: "600",
  },
  additionalLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  noDataText: {
    textAlign: "center",
    fontSize: 14,
  },
  chartCard: {
    marginBottom: Spacing.xl,
  },
  addWeightButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  addWeightButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 15,
  },
  weightListContainer: {
    marginBottom: Spacing.xl,
    gap: Spacing.sm,
  },
  weightEntry: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  weightEntryInfo: {
    flex: 1,
  },
  weightEntryValue: {
    fontSize: 17,
    fontWeight: "600",
  },
  weightEntryDate: {
    fontSize: 13,
    marginTop: 2,
  },
  deleteButton: {
    padding: Spacing.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "85%",
    maxWidth: 400,
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
  },
  modalTitle: {
    marginBottom: Spacing.xl,
    textAlign: "center",
  },
  logoutModalText: {
    textAlign: "center",
    marginBottom: Spacing.lg,
  },
  inputGroup: {
    marginBottom: Spacing.lg,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: Spacing.sm,
  },
  weightInput: {
    fontSize: 18,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  modalButtons: {
    flexDirection: "row",
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  modalButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: "center",
  },
  cancelButton: {
    borderWidth: 1,
  },
  saveButton: {},
  exportButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  exportButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.lg,
    borderWidth: 1.5,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  logoutText: {
    fontWeight: "600",
  },
  impressumLink: {
    alignItems: "center",
    marginTop: Spacing.xl,
  },
  impressumText: {
    fontSize: 14,
  },
});
