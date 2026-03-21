import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { HeaderButton } from "@react-navigation/elements";
import { Feather } from "@expo/vector-icons";

import ClientListScreen from "@/screens/trainer/ClientListScreen";
import AddClientScreen from "@/screens/trainer/AddClientScreen";
import ClientDetailScreen from "@/screens/trainer/ClientDetailScreen";
import TrainerSettingsScreen from "@/screens/trainer/TrainerSettingsScreen";
import ManageAppointmentsScreen from "@/screens/trainer/ManageAppointmentsScreen";
import MealPlanEditorScreen from "@/screens/trainer/MealPlanEditorScreen";
import UploadBodyCompositionScreen from "@/screens/trainer/UploadBodyCompositionScreen";
import ClientFoodDiaryScreen from "@/screens/trainer/ClientFoodDiaryScreen";
import ClientPackagesScreen from "@/screens/trainer/ClientPackagesScreen";
import TrainerNotificationsScreen from "@/screens/trainer/TrainerNotificationsScreen";
import ImpressumScreen from "@/screens/ImpressumScreen";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { HeaderTitle } from "@/components/HeaderTitle";
import { useTheme } from "@/hooks/useTheme";

export type TrainerClientsStackParamList = {
  ClientList: undefined;
  AddClient: undefined;
  ClientDetail: { clientId: string };
  ClientPackages: { clientId: string };
  TrainerSettings: undefined;
  TrainerNotifications: undefined;
  ManageAppointments: { clientId: string };
  MealPlanEditor: { clientId: string };
  UploadBodyComposition: { clientId: string };
  ClientFoodDiary: { clientId: string };
  Impressum: undefined;
};

const Stack = createNativeStackNavigator<TrainerClientsStackParamList>();

export default function TrainerClientsStackNavigator() {
  const screenOptions = useScreenOptions();
  const { theme } = useTheme();

  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="ClientList"
        component={ClientListScreen}
        options={({ navigation }) => ({
          headerTitle: () => <HeaderTitle title="TrainerHub" />,
          headerRight: () => (
            <>
              <HeaderButton onPress={() => navigation.navigate("TrainerNotifications")}>
                <Feather name="bell" size={22} color={theme.text} />
              </HeaderButton>
              <HeaderButton onPress={() => navigation.navigate("TrainerSettings")}>
                <Feather name="settings" size={22} color={theme.text} />
              </HeaderButton>
            </>
          ),
        })}
      />
      <Stack.Screen
        name="AddClient"
        component={AddClientScreen}
        options={{
          headerTitle: "Neuer Kunde",
        }}
      />
      <Stack.Screen
        name="ClientDetail"
        component={ClientDetailScreen}
        options={({ navigation }) => ({
          headerTitle: "Kunde",
          headerRight: () => (
            <HeaderButton onPress={() => navigation.navigate("TrainerSettings")}>
              <Feather name="settings" size={22} color={theme.text} />
            </HeaderButton>
          ),
        })}
      />
      <Stack.Screen
        name="TrainerSettings"
        component={TrainerSettingsScreen}
        options={{
          headerTitle: "Einstellungen",
        }}
      />
      <Stack.Screen
        name="TrainerNotifications"
        component={TrainerNotificationsScreen}
        options={{
          headerTitle: "Benachrichtigungen",
        }}
      />
      <Stack.Screen
        name="ManageAppointments"
        component={ManageAppointmentsScreen}
        options={{
          headerTitle: "Termine",
        }}
      />
      <Stack.Screen
        name="MealPlanEditor"
        component={MealPlanEditorScreen}
        options={{
          headerTitle: "Ernährungsplan",
        }}
      />
      <Stack.Screen
        name="UploadBodyComposition"
        component={UploadBodyCompositionScreen}
        options={{
          headerTitle: "Körperanalyse",
        }}
      />
      <Stack.Screen
        name="ClientFoodDiary"
        component={ClientFoodDiaryScreen}
        options={{
          headerTitle: "Ernährungstagebuch",
        }}
      />
      <Stack.Screen
        name="ClientPackages"
        component={ClientPackagesScreen}
        options={{
          headerTitle: "Trainingspakete",
        }}
      />
      <Stack.Screen
        name="Impressum"
        component={ImpressumScreen}
        options={{
          headerTitle: "Impressum",
        }}
      />
    </Stack.Navigator>
  );
}
