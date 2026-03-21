import React, { useState } from "react";
import { FlatList, View, StyleSheet, RefreshControl, Pressable, ScrollView, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { ClientCard } from "@/components/ClientCard";
import { EmptyState } from "@/components/EmptyState";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";

const emptyClientsImage = require("../../../assets/images/empty-clients.png");

interface Client {
  id: string;
  name: string;
  isArchived: boolean;
  nextAppointment?: string;
  adherencePercentage?: number;
  activePlan?: {
    name: string;
    remainingSessions: number;
    totalSessions: number;
  } | null;
}

export default function ClientListScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme, isDark } = useTheme();
  const { trainerData } = useAuth();
  const navigation = useNavigation<any>();
  const [searchText, setSearchText] = useState("");

  const { data: clients, isLoading, refetch, isRefetching } = useQuery<Client[]>({
    queryKey: ["/api/trainers", trainerData?.id, "clients"],
    enabled: !!trainerData?.id,
  });

  const handleClientPress = (clientId: string) => {
    navigation.navigate("ClientDetail", { clientId });
  };

  const handleAddClient = () => {
    navigation.navigate("AddClient");
  };

  if (isLoading) {
    return <LoadingScreen message="Lade Kunden..." />;
  }

  const filterBySearch = (c: Client) => 
    c.name.toLowerCase().includes(searchText.toLowerCase().trim());

  const activeClients = (clients || [])
    .filter(c => !c.isArchived && filterBySearch(c))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
  const archivedClients = (clients || [])
    .filter(c => c.isArchived && filterBySearch(c))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));

  const renderClientCard = (item: Client, isArchived: boolean) => (
    <View key={item.id} style={isArchived ? styles.archivedCard : undefined}>
      <ClientCard
        name={item.name}
        nextAppointment={isArchived ? undefined : item.nextAppointment}
        activePlan={isArchived ? undefined : item.activePlan}
        onPress={() => handleClientPress(item.id)}
        onSelectPlan={isArchived ? undefined : () => navigation.navigate("ClientPackages", { clientId: item.id })}
      />
      {isArchived ? (
        <View style={[styles.archivedBadge, { backgroundColor: theme.textSecondary + "20" }]}>
          <Feather name="archive" size={12} color={theme.textSecondary} />
          <ThemedText style={[styles.archivedBadgeText, { color: theme.textSecondary }]}>
            Archiviert
          </ThemedText>
        </View>
      ) : null}
    </View>
  );

  const renderContent = () => {
    if (activeClients.length === 0 && archivedClients.length === 0) {
      return (
        <EmptyState
          image={emptyClientsImage}
          title="Noch keine Kunden"
          message="Füge deinen ersten Kunden hinzu, um Ernährungspläne und Termine zu teilen."
          actionLabel="Kunde hinzufügen"
          onAction={handleAddClient}
        />
      );
    }

    return (
      <>
        {activeClients.map(client => renderClientCard(client, false))}
        
        {archivedClients.length > 0 ? (
          <>
            <View style={styles.archivedSection}>
              <View style={[styles.archivedDivider, { backgroundColor: theme.border }]} />
              <ThemedText style={[styles.archivedTitle, { color: theme.textSecondary }]}>
                <Feather name="archive" size={14} color={theme.textSecondary} /> Archiviert ({archivedClients.length})
              </ThemedText>
              <View style={[styles.archivedDivider, { backgroundColor: theme.border }]} />
            </View>
            {archivedClients.map(client => renderClientCard(client, true))}
          </>
        ) : null}
      </>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <FlatList
        data={[1]}
        renderItem={() => renderContent()}
        keyExtractor={() => "content"}
        ListHeaderComponent={
          <View style={[styles.searchContainer, { backgroundColor: theme.backgroundSecondary, borderColor: theme.border }]}>
            <Feather name="search" size={18} color={theme.textSecondary} />
            <TextInput
              style={[styles.searchInput, { color: theme.text }]}
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Kunden suchen..."
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchText.length > 0 ? (
              <Pressable onPress={() => setSearchText("")} hitSlop={8}>
                <Feather name="x" size={18} color={theme.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        }
        contentContainerStyle={[
          styles.list,
          {
            paddingTop: headerHeight + Spacing.xl,
            paddingBottom: tabBarHeight + Spacing["3xl"] + 70,
          },
          (!clients || clients.length === 0) && styles.emptyList,
        ]}
        scrollIndicatorInsets={{ bottom: insets.bottom }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={theme.primary}
          />
        }
      />

      <Pressable
        style={[
          styles.fab,
          { backgroundColor: theme.primary, bottom: tabBarHeight + Spacing.xl },
          Shadows.fab,
        ]}
        onPress={handleAddClient}
      >
        <Feather name="plus" size={24} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: Spacing.xs,
  },
  list: {
    paddingHorizontal: Spacing.lg,
  },
  emptyList: {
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
  archivedSection: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: Spacing.xl,
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  archivedDivider: {
    flex: 1,
    height: 1,
  },
  archivedTitle: {
    fontSize: 13,
    fontWeight: "500",
  },
  archivedCard: {
    opacity: 0.7,
    position: "relative",
  },
  archivedBadge: {
    position: "absolute",
    top: Spacing.sm,
    right: Spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    gap: 4,
  },
  archivedBadgeText: {
    fontSize: 10,
    fontWeight: "500",
  },
});
