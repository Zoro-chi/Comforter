import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import {
  Feather,
  FontAwesome5,
  Ionicons,
  MaterialIcons,
} from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function SettingsScreen() {
  const { colors } = useTheme();
  const { user, signOut } = useAuth();
  const router = useRouter();

  // Get user's display name (name, nickname, or fallback)
  const profile = (user?.preferences as any)?.userProfile || {};
  const displayName =
    profile.name || profile.nickname || user?.name || "Friend";
  const isAnonymous = !!user?.anonUserId;

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: "Settings",
          headerBackTitle: "Home",
          headerShown: true,
        }}
      />
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.contentContainer}
      >
        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: colors.surface }]}>
          <View
            style={[
              styles.avatarContainer,
              { backgroundColor: colors.primary + "20" },
            ]}
          >
            <FontAwesome5 name="user" size={32} color={colors.primary} />
          </View>
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: colors.text }]}>
              {displayName}
            </Text>
            <Text style={[styles.profileStatus, { color: colors.secondary }]}>
              {isAnonymous
                ? "Anonymous User"
                : user?.email || "Registered User"}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => router.push("/profile")}
          >
            <Feather name="edit-2" size={18} color={colors.secondary} />
          </TouchableOpacity>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.statNumber, { color: colors.primary }]}>
              7
            </Text>
            <Text style={[styles.statLabel, { color: colors.secondary }]}>
              Streak
            </Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.statNumber, { color: colors.primary }]}>
              12
            </Text>
            <Text style={[styles.statLabel, { color: colors.secondary }]}>
              Devotional
            </Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.statNumber, { color: colors.primary }]}>
              3
            </Text>
            <Text style={[styles.statLabel, { color: colors.secondary }]}>
              Prayers
            </Text>
          </View>
        </View>

        {/* Preferences Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Preferences
          </Text>
          <View
            style={[styles.sectionCard, { backgroundColor: colors.surface }]}
          >
            <TouchableOpacity
              style={styles.settingItem}
              onPress={() => router.push("/preferences")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <Feather name="sliders" size={20} color={colors.primary} />
                <Text style={[styles.settingText, { color: colors.text }]}>
                  Spiritual Preferences
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={colors.secondary}
              />
            </TouchableOpacity>

            <View
              style={[styles.separator, { backgroundColor: colors.border }]}
            />

            <TouchableOpacity
              style={styles.settingItem}
              onPress={() => router.push("/theme-settings")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <Feather name="moon" size={20} color={colors.primary} />
                <Text style={[styles.settingText, { color: colors.text }]}>
                  Theme
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={colors.secondary}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Notifications Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Notifications
          </Text>
          <View
            style={[styles.sectionCard, { backgroundColor: colors.surface }]}
          >
            <TouchableOpacity
              style={styles.settingItem}
              onPress={() => router.push("/notifications")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <Ionicons
                  name="notifications-outline"
                  size={20}
                  color={colors.primary}
                />
                <Text style={[styles.settingText, { color: colors.text }]}>
                  Push Notifications
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={colors.secondary}
              />
            </TouchableOpacity>

            <View
              style={[styles.separator, { backgroundColor: colors.border }]}
            />

            <TouchableOpacity
              style={styles.settingItem}
              onPress={() => router.push("/reminders")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <Feather name="clock" size={20} color={colors.primary} />
                <Text style={[styles.settingText, { color: colors.text }]}>
                  Daily Reminders
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={colors.secondary}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Account Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Account
          </Text>
          <View
            style={[styles.sectionCard, { backgroundColor: colors.surface }]}
          >
            <TouchableOpacity
              style={styles.settingItem}
              onPress={() => router.push("/privacy")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <MaterialIcons
                  name="privacy-tip"
                  size={20}
                  color={colors.primary}
                />
                <Text style={[styles.settingText, { color: colors.text }]}>
                  Privacy & Data
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={colors.secondary}
              />
            </TouchableOpacity>

            <View
              style={[styles.separator, { backgroundColor: colors.border }]}
            />

            <TouchableOpacity
              style={styles.settingItem}
              onPress={() => router.push("/backup")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <Feather
                  name="download-cloud"
                  size={20}
                  color={colors.primary}
                />
                <Text style={[styles.settingText, { color: colors.text }]}>
                  Backup & Sync
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={colors.secondary}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Support Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Support
          </Text>
          <View
            style={[styles.sectionCard, { backgroundColor: colors.surface }]}
          >
            <TouchableOpacity
              style={styles.settingItem}
              onPress={() => router.push("/help")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <Feather name="help-circle" size={20} color={colors.primary} />
                <Text style={[styles.settingText, { color: colors.text }]}>
                  Help & FAQ
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={colors.secondary}
              />
            </TouchableOpacity>

            <View
              style={[styles.separator, { backgroundColor: colors.border }]}
            />

            <TouchableOpacity
              style={styles.settingItem}
              onPress={() => router.push("/contact")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <Feather name="mail" size={20} color={colors.primary} />
                <Text style={[styles.settingText, { color: colors.text }]}>
                  Contact Support
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={colors.secondary}
              />
            </TouchableOpacity>

            <View
              style={[styles.separator, { backgroundColor: colors.border }]}
            />

            <TouchableOpacity
              style={styles.settingItem}
              onPress={() => router.push("/about")}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <Feather name="info" size={20} color={colors.primary} />
                <Text style={[styles.settingText, { color: colors.text }]}>
                  About Comforter
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={colors.secondary}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Sign Out Button */}
        <TouchableOpacity
          style={[
            styles.signOutButton,
            { backgroundColor: colors.error || "#E11D48" },
          ]}
          onPress={async () => {
            await signOut();
            router.replace("/auth");
          }}
          activeOpacity={0.85}
        >
          <Feather name="log-out" size={20} color="#FFFFFF" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    borderRadius: 16,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  avatarContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 4,
  },
  profileStatus: {
    fontSize: 14,
  },
  editButton: {
    padding: 8,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 32,
    gap: 12,
  },
  statCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "500",
    textAlign: "center",
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 12,
    marginLeft: 4,
  },
  sectionCard: {
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  settingLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  settingText: {
    fontSize: 16,
    fontWeight: "500",
    marginLeft: 16,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 56,
  },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    marginTop: 20,
    gap: 8,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  signOutText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
