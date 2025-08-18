import React from "react";
import { View, StyleSheet } from "react-native";
import { Stack } from "expo-router";
import { ToastDemo } from "@/components/ToastDemo";
import { useTheme } from "@/contexts/ThemeContext";

export default function ToastDemoScreen() {
  const { colors } = useTheme();

  return (
    <>
      <Stack.Screen
        options={{
          title: "Toast Demo",
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
        }}
      />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ToastDemo />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
