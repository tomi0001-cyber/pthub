import React, { useState } from "react";
import { View, StyleSheet, FlatList, Pressable, Alert, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useRoute, RouteProp } from "@react-navigation/native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { TextInput } from "@/components/TextInput";
import { DateTimePicker } from "@/components/DateTimePicker";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useTheme } from "@/hooks/useTheme";
import { apiRequest } from "@/lib/query-client";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";

type ParamList = {
  ManageAppointments: { clientId: string };
};

interface Appointment {
  id: string;
  title: string;
  startTime: string;
  endTime?: string;
  location?: string;
}

const emptyImage = require("../../../assets/images/empty-clients.png");

export default function ManageAppointmentsScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme, isDark } = useTheme();
  const route = useRoute<RouteProp<ParamList, "ManageAppointments">>();
  const queryClient = useQueryClient();
  const { clientId } = route.params;

  const [showForm, setShowForm] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [title, setTitle] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(new Date());
  const [location, setLocation] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  const { data: appointments, isLoading } = useQuery<Appointment[]>({
    queryKey: ["/api/clients", clientId, "appointments"],
    enabled: !!clientId,
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", `/api/appointments`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId, "appointments"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      resetForm();
    },
    onError: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await apiRequest("PATCH", `/api/appointments/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId, "appointments"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      resetForm();
    },
    onError: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/appointments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId, "appointments"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowDeleteConfirm(null);
    },
    onError: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });

  const resetForm = () => {
    setShowForm(false);
    setEditingAppointment(null);
    setTitle("");
    setAppointmentDate(new Date());
    setLocation("");
  };

  const handleCreate = () => {
    if (!title.trim()) return;

    createMutation.mutate({
      clientId,
      title: title.trim(),
      startTime: appointmentDate.toISOString(),
      location: location.trim() || undefined,
    });
  };

  const handleUpdate = () => {
    if (!editingAppointment || !title.trim()) return;

    updateMutation.mutate({
      id: editingAppointment.id,
      data: {
        title: title.trim(),
        startTime: appointmentDate.toISOString(),
        location: location.trim() || undefined,
      },
    });
  };

  const handleEdit = (appointment: Appointment) => {
    setEditingAppointment(appointment);
    setTitle(appointment.title);
    setAppointmentDate(new Date(appointment.startTime));
    setLocation(appointment.location || "");
    setShowForm(true);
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

  if (isLoading) {
    return <LoadingScreen message="Lade Termine..." />;
  }

  const renderItem = ({ item, index }: { item: Appointment; index: number }) => (
    <View
      style={[
        styles.appointmentCard,
        {
          backgroundColor: index === 0 ? theme.primary : theme.backgroundDefault,
        },
        isDark ? null : Shadows.card,
      ]}
    >
      {index === 0 ? (
        <View style={styles.nextBadge}>
          <ThemedText style={styles.nextBadgeText}>Nächster Termin</ThemedText>
        </View>
      ) : null}

      <View style={styles.cardContent}>
        <View style={styles.dateContainer}>
          <ThemedText
            style={[styles.dateDay, { color: index === 0 ? "#fff" : theme.text }]}
          >
            {formatAppointmentDate(item.startTime).split(" ")[0]}
          </ThemedText>
          <ThemedText
            style={[styles.dateMonth, { color: index === 0 ? "rgba(255,255,255,0.8)" : theme.textSecondary }]}
          >
            {formatAppointmentDate(item.startTime).split(" ").slice(1).join(" ")}
          </ThemedText>
        </View>

        <View style={[styles.divider, { backgroundColor: index === 0 ? "rgba(255,255,255,0.2)" : theme.border }]} />

        <View style={styles.details}>
          <ThemedText
            style={[styles.cardTitle, { color: index === 0 ? "#fff" : theme.text }]}
          >
            {item.title}
          </ThemedText>
          <View style={styles.infoRow}>
            <Feather name="clock" size={14} color={index === 0 ? "rgba(255,255,255,0.8)" : theme.textSecondary} />
            <ThemedText
              style={[styles.infoText, { color: index === 0 ? "rgba(255,255,255,0.9)" : theme.textSecondary }]}
            >
              {formatAppointmentTime(item.startTime)}
            </ThemedText>
          </View>
          {item.location ? (
            <View style={styles.infoRow}>
              <Feather name="map-pin" size={14} color={index === 0 ? "rgba(255,255,255,0.8)" : theme.textSecondary} />
              <ThemedText
                style={[styles.infoText, { color: index === 0 ? "rgba(255,255,255,0.9)" : theme.textSecondary }]}
              >
                {item.location}
              </ThemedText>
            </View>
          ) : null}
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => handleEdit(item)}
            hitSlop={8}
            style={styles.actionButton}
          >
            <Feather name="edit-2" size={18} color={index === 0 ? "rgba(255,255,255,0.9)" : theme.primary} />
          </Pressable>
          <Pressable
            onPress={() => setShowDeleteConfirm(item.id)}
            hitSlop={8}
            style={styles.actionButton}
          >
            <Feather name="trash-2" size={18} color={index === 0 ? "rgba(255,255,255,0.9)" : theme.error} />
          </Pressable>
        </View>
      </View>
    </View>
  );

  const renderEmpty = () => (
    <EmptyState
      image={emptyImage}
      title="Keine Termine"
      message="Erstelle den ersten Termin für deinen Kunden."
      actionLabel="Termin erstellen"
      onAction={() => setShowForm(true)}
    />
  );

  const isEditing = !!editingAppointment;
  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      {showForm ? (
        <View
          style={[
            styles.formContainer,
            {
              paddingTop: headerHeight + Spacing.xl,
              paddingBottom: insets.bottom + Spacing["3xl"],
            },
          ]}
        >
          <ThemedText type="h3" style={styles.formTitle}>
            {isEditing ? "Termin bearbeiten" : "Neuer Termin"}
          </ThemedText>

          <TextInput
            label="Titel *"
            placeholder="z.B. Personal Training"
            value={title}
            onChangeText={setTitle}
            icon="calendar"
          />

          <DateTimePicker
            label="Datum und Uhrzeit *"
            value={appointmentDate}
            onChange={setAppointmentDate}
            mode="datetime"
          />

          <TextInput
            label="Ort (optional)"
            placeholder="z.B. Fitnessstudio"
            value={location}
            onChangeText={setLocation}
            icon="map-pin"
          />

          <View style={styles.formButtons}>
            <Pressable
              style={[styles.cancelButton, { borderColor: theme.border }]}
              onPress={resetForm}
            >
              <ThemedText>Abbrechen</ThemedText>
            </Pressable>
            <Button
              onPress={isEditing ? handleUpdate : handleCreate}
              disabled={isSaving || !title.trim()}
              style={styles.submitButton}
            >
              {isSaving ? "Speichern..." : isEditing ? "Aktualisieren" : "Erstellen"}
            </Button>
          </View>
        </View>
      ) : (
        <>
          <FlatList
            data={appointments || []}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[
              styles.list,
              {
                paddingTop: headerHeight + Spacing.xl,
                paddingBottom: tabBarHeight + Spacing["3xl"] + 70,
              },
              (!appointments || appointments.length === 0) && styles.emptyList,
            ]}
            ListEmptyComponent={renderEmpty}
          />

          {appointments && appointments.length > 0 ? (
            <Pressable
              style={[
                styles.fab,
                { backgroundColor: theme.primary, bottom: tabBarHeight + Spacing.xl },
                Shadows.fab,
              ]}
              onPress={() => setShowForm(true)}
            >
              <Feather name="plus" size={24} color="#fff" />
            </Pressable>
          ) : null}
        </>
      )}

      <Modal visible={showDeleteConfirm !== null} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.cardBg }]}>
            <Feather name="alert-triangle" size={40} color={theme.error} style={styles.modalIcon} />
            <ThemedText type="h3" style={styles.modalTitle}>
              Termin löschen?
            </ThemedText>
            <ThemedText style={[styles.modalMessage, { color: theme.textSecondary }]}>
              Dieser Termin wird unwiderruflich gelöscht.
            </ThemedText>
            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.cancelButton, { borderColor: theme.border, flex: 1 }]}
                onPress={() => setShowDeleteConfirm(null)}
              >
                <ThemedText>Abbrechen</ThemedText>
              </Pressable>
              <Pressable
                style={[styles.deleteButton, { flex: 1 }]}
                onPress={() => {
                  if (showDeleteConfirm) deleteMutation.mutate(showDeleteConfirm);
                }}
              >
                <ThemedText style={{ color: "#fff", fontWeight: "600" }}>
                  {deleteMutation.isPending ? "Löschen..." : "Löschen"}
                </ThemedText>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  list: {
    paddingHorizontal: Spacing.lg,
  },
  emptyList: {
    flex: 1,
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
  },
  formTitle: {
    marginBottom: Spacing.xl,
  },
  formButtons: {
    flexDirection: "row",
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  cancelButton: {
    height: Spacing.buttonHeight,
    borderWidth: 1.5,
    borderRadius: BorderRadius.full,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.xl,
  },
  submitButton: {
    flex: 1,
  },
  fab: {
    position: "absolute",
    right: Spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  appointmentCard: {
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
  cardContent: {
    flexDirection: "row",
    padding: Spacing.lg,
    alignItems: "center",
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
    height: "100%",
    marginHorizontal: Spacing.lg,
  },
  details: {
    flex: 1,
  },
  cardTitle: {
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
  actions: {
    gap: Spacing.md,
    marginLeft: Spacing.sm,
  },
  actionButton: {
    padding: Spacing.xs,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    padding: Spacing.xl,
  },
  modalContent: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    width: "100%",
    maxWidth: 340,
    alignItems: "center",
  },
  modalIcon: {
    marginBottom: Spacing.md,
  },
  modalTitle: {
    marginBottom: Spacing.sm,
    textAlign: "center",
  },
  modalMessage: {
    textAlign: "center",
    marginBottom: Spacing.xl,
    fontSize: 14,
  },
  modalButtons: {
    flexDirection: "row",
    gap: Spacing.md,
    width: "100%",
  },
  deleteButton: {
    height: Spacing.buttonHeight,
    backgroundColor: "#E63946",
    borderRadius: BorderRadius.full,
    alignItems: "center",
    justifyContent: "center",
  },
});
