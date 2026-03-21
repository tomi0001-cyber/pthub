import React from "react";
import { Platform, StyleSheet, View, Image, Text, Pressable } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";

import TodayScreen from "@/screens/client/TodayScreen";
import AddFoodScreen from "@/screens/client/AddFoodScreen";
import TrainingScreen from "@/screens/client/TrainingScreen";
import ClientProfileScreen from "@/screens/client/ProfileScreen";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { HeaderTitle } from "@/components/HeaderTitle";
import { SelectedDateProvider } from "@/contexts/SelectedDateContext";
import { getApiUrl } from "@/lib/query-client";
import { FontFamilies } from "@/constants/theme";

export type ClientTabParamList = {
  Today: undefined;
  AddFood: undefined;
  Training: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<ClientTabParamList>();

export default function ClientTabNavigator() {
  const { theme, isDark } = useTheme();
  const { clientData } = useAuth();

  const getFullLogoUrl = (url: string | undefined) => {
    if (!url) return null;
    if (url.startsWith("http")) return url;
    return `${getApiUrl()}${url}`;
  };

  const trainerLogoUrl = getFullLogoUrl(clientData?.trainerLogo);
  const trainerName = clientData?.trainerName || "TrainerHub";

  return (
    <SelectedDateProvider>
    <Tab.Navigator
      screenOptions={{
        headerTransparent: true,
        headerShadowVisible: false,
        headerTintColor: theme.text,
        headerTitleStyle: { color: theme.text },
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.tabIconDefault,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: Platform.select({
            ios: "transparent",
            android: theme.backgroundRoot,
          }),
          borderTopWidth: 0,
          elevation: 0,
        },
        tabBarBackground: () =>
          Platform.OS === "ios" ? (
            <BlurView
              intensity={100}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.backgroundRoot }]} />
          ),
      }}
    >
      <Tab.Screen
        name="Today"
        component={TodayScreen}
        options={({ navigation }) => ({
          title: "Plan",
          headerTitle: () => (
            <View style={styles.headerTitleContainer}>
              {trainerLogoUrl ? (
                <Image
                  source={{ uri: trainerLogoUrl }}
                  style={styles.trainerLogo}
                  resizeMode="cover"
                />
              ) : null}
              <Text style={[styles.headerTitleText, { color: theme.text }]}>
                {trainerName}
              </Text>
            </View>
          ),
          tabBarIcon: ({ color, size }) => (
            <Feather name="calendar" size={size} color={color} />
          ),
          headerRight: () => (
            <Pressable 
              onPress={() => navigation.navigate("Profile")}
              style={styles.headerButton}
              hitSlop={8}
            >
              <Feather name="user" size={22} color={theme.text} />
            </Pressable>
          ),
        })}
      />
      <Tab.Screen
        name="AddFood"
        component={AddFoodScreen}
        options={({ navigation }) => ({
          title: "Hinzufügen",
          headerTitle: "Lebensmittel suchen",
          tabBarIcon: ({ color, size }) => (
            <Feather name="plus-circle" size={size} color={color} />
          ),
          headerRight: () => (
            <Pressable 
              onPress={() => navigation.navigate("Profile")}
              style={styles.headerButton}
              hitSlop={8}
            >
              <Feather name="user" size={22} color={theme.text} />
            </Pressable>
          ),
        })}
      />
      <Tab.Screen
        name="Training"
        component={TrainingScreen}
        options={({ navigation }) => ({
          title: "Paket",
          headerTitle: "Mein Training",
          tabBarIcon: ({ color, size }) => (
            <Feather name="activity" size={size} color={color} />
          ),
          headerRight: () => (
            <Pressable 
              onPress={() => navigation.navigate("Profile")}
              style={styles.headerButton}
              hitSlop={8}
            >
              <Feather name="user" size={22} color={theme.text} />
            </Pressable>
          ),
        })}
      />
      <Tab.Screen
        name="Profile"
        component={ClientProfileScreen}
        options={{
          title: "Profil",
          headerTitle: "Mein Profil",
          tabBarIcon: ({ color, size }) => (
            <Feather name="user" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
    </SelectedDateProvider>
  );
}

const styles = StyleSheet.create({
  headerTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  trainerLogo: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  headerTitleText: {
    fontSize: 18,
    fontWeight: "700",
    fontFamily: FontFamilies.heading,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  headerButton: {
    padding: 8,
    marginRight: 8,
  },
});
