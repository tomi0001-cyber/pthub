import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import LoginScreen from "@/screens/LoginScreen";
import TrainerTabNavigator from "@/navigation/TrainerTabNavigator";
import ClientTabNavigator from "@/navigation/ClientTabNavigator";
import ImpressumScreen from "@/screens/ImpressumScreen";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAuth } from "@/contexts/AuthContext";
import { useScreenOptions } from "@/hooks/useScreenOptions";

export type RootStackParamList = {
  Login: undefined;
  TrainerTabs: undefined;
  ClientTabs: undefined;
  Impressum: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootStackNavigator() {
  const { isAuthenticated, userType, isLoading } = useAuth();
  const screenOptions = useScreenOptions();

  if (isLoading) {
    return <LoadingScreen message="Lade..." />;
  }

  return (
    <Stack.Navigator screenOptions={{ ...screenOptions, headerShown: false }}>
      {!isAuthenticated ? (
        <Stack.Screen name="Login" component={LoginScreen} />
      ) : userType === "trainer" ? (
        <Stack.Screen name="TrainerTabs" component={TrainerTabNavigator} />
      ) : (
        <>
          <Stack.Screen name="ClientTabs" component={ClientTabNavigator} />
          <Stack.Screen
            name="Impressum"
            component={ImpressumScreen}
            options={{
              headerShown: true,
              headerTitle: "Impressum",
            }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}
