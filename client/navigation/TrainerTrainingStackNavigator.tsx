import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { HeaderButton } from "@react-navigation/elements";
import { Feather } from "@expo/vector-icons";

import TrainingPlansScreen from "@/screens/trainer/TrainingPlansScreen";
import AssignPlanScreen from "@/screens/trainer/AssignPlanScreen";
import TrainerSettingsScreen from "@/screens/trainer/TrainerSettingsScreen";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { HeaderTitle } from "@/components/HeaderTitle";
import { useTheme } from "@/hooks/useTheme";

export type TrainerTrainingStackParamList = {
  TrainingPlansList: undefined;
  TrainerSettings: undefined;
  AssignPlan: { planId: string };
  ClientTrainingDetail: { clientId: string; clientPlanId: string };
};

const Stack = createNativeStackNavigator<TrainerTrainingStackParamList>();

export default function TrainerTrainingStackNavigator() {
  const screenOptions = useScreenOptions();
  const { theme } = useTheme();

  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="TrainingPlansList"
        component={TrainingPlansScreen}
        options={({ navigation }) => ({
          headerTitle: () => <HeaderTitle title="Pakete" />,
          headerRight: () => (
            <HeaderButton onPress={() => navigation.navigate("TrainerSettings")}>
              <Feather name="settings" size={22} color={theme.text} />
            </HeaderButton>
          ),
        })}
      />
      <Stack.Screen
        name="AssignPlan"
        component={AssignPlanScreen}
        options={{
          headerTitle: "Plan verwalten",
        }}
      />
      <Stack.Screen
        name="TrainerSettings"
        component={TrainerSettingsScreen}
        options={{
          headerTitle: "Einstellungen",
        }}
      />
    </Stack.Navigator>
  );
}
