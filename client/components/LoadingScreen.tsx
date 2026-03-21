import React from "react";
import { View, StyleSheet, ActivityIndicator, ImageBackground, Image } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { Spacing, FontFamilies } from "@/constants/theme";

import splashBackground from "../../assets/images/splash-background.png";
import appIcon from "../../assets/images/icon.png";

interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({ message = "Laden..." }: LoadingScreenProps) {
  return (
    <ImageBackground
      source={splashBackground}
      style={styles.background}
      blurRadius={8}
      resizeMode="cover"
    >
      <View style={styles.overlay}>
        <Image source={appIcon} style={styles.logo} resizeMode="contain" />
        <ThemedText style={styles.appName}>TrainerHub</ThemedText>
        <ActivityIndicator
          size="large"
          color="#E63946"
          style={styles.spinner}
        />
        <ThemedText style={styles.message}>{message}</ThemedText>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: Spacing.lg,
  },
  appName: {
    fontSize: 32,
    fontFamily: FontFamilies.heading,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 2,
    marginBottom: Spacing["3xl"],
  },
  spinner: {
    marginBottom: Spacing.lg,
  },
  message: {
    fontSize: 16,
    fontFamily: FontFamilies.body,
    color: "rgba(255, 255, 255, 0.7)",
  },
});
