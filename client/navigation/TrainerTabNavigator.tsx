import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import { Platform, View } from "react-native";
import { BlurView } from "expo-blur";

import { useTheme } from "@/hooks/useTheme";
import TrainerClientsStackNavigator from "./TrainerClientsStackNavigator";
import TrainerTrainingStackNavigator from "./TrainerTrainingStackNavigator";

export type TrainerTabParamList = {
  ClientsTab: undefined;
  TrainingTab: undefined;
};

const Tab = createBottomTabNavigator<TrainerTabParamList>();

export default function TrainerTabNavigator() {
  const { theme, isDark } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: {
          position: "absolute",
          borderTopWidth: 0,
          elevation: 0,
          backgroundColor: Platform.OS === "ios" ? "transparent" : theme.backgroundDefault,
        },
        tabBarBackground: () =>
          Platform.OS === "ios" ? (
            <BlurView
              tint={isDark ? "dark" : "light"}
              intensity={100}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
              }}
            />
          ) : (
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: theme.backgroundDefault,
              }}
            />
          ),
      }}
    >
      <Tab.Screen
        name="ClientsTab"
        component={TrainerClientsStackNavigator}
        options={{
          tabBarLabel: "Kunden",
          tabBarIcon: ({ color, size }) => <Feather name="users" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="TrainingTab"
        component={TrainerTrainingStackNavigator}
        options={{
          tabBarLabel: "Pakete",
          tabBarIcon: ({ color, size }) => <Feather name="activity" size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}
