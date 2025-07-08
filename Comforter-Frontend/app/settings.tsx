import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Feather, FontAwesome5 } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function SettingsScreen() {
  const { colors } = useTheme();
  const background = colors.background;
  const text = colors.text;
  const secondary = colors.secondary;
  const card = colors.surface;
  const router = useRouter();
  const { signOut } = useAuth();

  return (
    <>
      <Stack.Screen
        options={{ headerTitle: "Settings", headerBackTitle: "Home" }}
      />
      <View style={[styles.container, { backgroundColor: background }]}>
        <Text style={[styles.title, { color: text }]}>
          Settings & Preferences
        </Text>
        <View className="listSection" style={styles.listSection}>
          <TouchableOpacity style={styles.listItem} activeOpacity={0.8}>
            <View style={styles.iconLabelRow}>
              <FontAwesome5
                name="user-circle"
                size={24}
                color={secondary}
                style={styles.listIcon}
              />
              <Text style={[styles.listItemText, { color: text }]}>
                Profile
              </Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.listItem}
            activeOpacity={0.8}
            onPress={() => router.push("/preferences")}
          >
            <View style={styles.iconLabelRow}>
              <Feather
                name="sliders"
                size={24}
                color={secondary}
                style={styles.listIcon}
              />
              <Text style={[styles.listItemText, { color: text }]}>
                Preferences
              </Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.listItem}
            activeOpacity={0.8}
            onPress={() => router.push("/theme-settings")}
          >
            <View style={styles.iconLabelRow}>
              <Feather
                name="moon"
                size={24}
                color={secondary}
                style={styles.listIcon}
              />
              <Text style={[styles.listItemText, { color: text, flex: 1 }]}>
                Theme
              </Text>
            </View>
          </TouchableOpacity>
        </View>
        {/* Sign Out Button at the bottom */}
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          style={{
            marginTop: 32,
            marginBottom: 32,
            alignSelf: "center",
            backgroundColor: colors.error || "#E11D48",
            paddingVertical: 16,
            paddingHorizontal: 48,
            borderRadius: 12,
            minWidth: 180,
          }}
          onPress={async () => {
            await signOut();
            router.replace("/auth");
          }}
          activeOpacity={0.85}
        >
          <Text style={{ color: "#fff", fontSize: 18, fontWeight: "600" }}>
            Sign Out
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "flex-start",
    justifyContent: "flex-start",
    padding: 0,
  },
  title: {
    fontSize: 32,
    fontWeight: "700",
    marginBottom: 24,
    marginTop: 48,
    marginLeft: 24,
  },
  listSection: {
    width: "100%",
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#3333",
  },
  listItem: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 22,
    paddingHorizontal: 24,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#3333",
    backgroundColor: "transparent",
  },
  iconLabelRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  listIcon: {
    marginRight: 18,
  },
  listItemText: {
    fontSize: 18,
    fontWeight: "500",
  },
});
