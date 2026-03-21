import React from "react";
import { View, StyleSheet, ScrollView, Linking, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing } from "@/constants/theme";

export default function ImpressumScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme } = useTheme();

  const handleCall = () => {
    Linking.openURL("tel:+4916096879639");
  };

  const handleEmail = () => {
    Linking.openURL("mailto:tobiasmitter@gmx.de");
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: headerHeight + Spacing.xl,
          paddingBottom: insets.bottom + Spacing.xl,
        },
      ]}
    >
      <ThemedText type="h2" style={styles.title}>
        Impressum
      </ThemedText>

      <View style={styles.section}>
        <ThemedText type="h4" style={styles.sectionTitle}>
          Anbieter
        </ThemedText>
        <ThemedText style={styles.text}>
          Tobias Mitter{"\n"}
          Priembergweg 64{"\n"}
          45257 Essen
        </ThemedText>
      </View>

      <View style={styles.section}>
        <ThemedText type="h4" style={styles.sectionTitle}>
          Kontakt
        </ThemedText>
        <Pressable style={styles.contactRow} onPress={handleCall}>
          <Feather name="phone" size={16} color={theme.primary} />
          <ThemedText style={[styles.contactText, { color: theme.primary }]}>
            +49 160 96879639
          </ThemedText>
        </Pressable>
        <Pressable style={styles.contactRow} onPress={handleEmail}>
          <Feather name="mail" size={16} color={theme.primary} />
          <ThemedText style={[styles.contactText, { color: theme.primary }]}>
            tobiasmitter@gmx.de
          </ThemedText>
        </Pressable>
      </View>

      <View style={styles.section}>
        <ThemedText type="h4" style={styles.sectionTitle}>
          Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV
        </ThemedText>
        <ThemedText style={styles.text}>
          Tobias Mitter{"\n"}
          Priembergweg 64{"\n"}
          45257 Essen
        </ThemedText>
      </View>

      <View style={styles.section}>
        <ThemedText type="h4" style={styles.sectionTitle}>
          Haftung für Inhalte
        </ThemedText>
        <ThemedText style={styles.text}>
          Die Inhalte der App wurden mit größter Sorgfalt erstellt. Für die Richtigkeit, Vollständigkeit und Aktualität der Inhalte kann jedoch keine Gewähr übernommen werden.
        </ThemedText>
      </View>

      <View style={styles.section}>
        <ThemedText type="h4" style={styles.sectionTitle}>
          Haftung für Links
        </ThemedText>
        <ThemedText style={styles.text}>
          Die App enthält Links zu externen Webseiten Dritter. Auf deren Inhalte habe ich keinen Einfluss und übernehme daher keine Gewähr. Für die Inhalte der verlinkten Seiten ist stets der jeweilige Anbieter oder Betreiber verantwortlich.
        </ThemedText>
      </View>

      <View style={styles.section}>
        <ThemedText type="h4" style={styles.sectionTitle}>
          Urheberrecht
        </ThemedText>
        <ThemedText style={styles.text}>
          Die durch mich erstellten Inhalte und Werke in dieser App unterliegen dem deutschen Urheberrecht. Die Vervielfältigung oder Bearbeitung bedarf meiner schriftlichen Zustimmung.
        </ThemedText>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.xl,
  },
  title: {
    marginBottom: Spacing.xl,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    marginBottom: Spacing.sm,
  },
  text: {
    lineHeight: 22,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  contactText: {
    fontWeight: "500",
  },
});
