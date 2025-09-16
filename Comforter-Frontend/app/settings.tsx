import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useToast } from "@/contexts/ToastContext";
import { updateProfile, updateEmail } from "firebase/auth";
import {
  Feather,
  FontAwesome5,
  Ionicons,
  MaterialIcons,
} from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useState } from "react";
import useDisplayName from "@/hooks/useDisplayName";
import { useUserStats } from "@/hooks/useUserStats";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Modal,
  TextInput,
  ActivityIndicator,
} from "react-native";

export default function SettingsScreen() {
  const { colors } = useTheme();
  const { user, signOut, firebaseUser, refreshUserProfile } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const { stats, loading: statsLoading } = useUserStats();

  const handleBackPress = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      // If there's no history to go back to (e.g., direct navigation or refresh),
      // navigate to the main screen
      router.push("/(tabs)");
    }
  };

  // Profile editing state
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editingName, setEditingName] = useState(user?.name || "");
  const [editingEmail, setEditingEmail] = useState(user?.email || "");
  const [isSaving, setIsSaving] = useState(false);

  // Display name (uses anonymous prefs if available)
  const displayName = useDisplayName();
  const isAnonymous = !!user?.anonUserId;

  const openEditModal = () => {
    if (isAnonymous) {
      showToast({
        type: "warning",
        message: "Please sign in to edit your profile",
      });
      return;
    }

    setEditingName(user?.name || "");
    setEditingEmail(user?.email || "");
    setIsEditModalVisible(true);
  };

  const closeEditModal = () => {
    setIsEditModalVisible(false);
    setEditingName(user?.name || "");
    setEditingEmail(user?.email || "");
  };

  const handleSaveProfile = async () => {
    if (!user || !firebaseUser) {
      showToast({
        type: "error",
        message: "Please sign in to update your profile",
      });
      return;
    }

    if (!editingName.trim()) {
      showToast({
        type: "warning",
        message: "Name cannot be empty",
      });
      return;
    }

    if (!editingEmail.trim()) {
      showToast({
        type: "warning",
        message: "Email cannot be empty",
      });
      return;
    }

    setIsSaving(true);

    try {
      // Update Firebase profile first
      if (firebaseUser) {
        // Update display name in Firebase
        if (editingName !== firebaseUser.displayName) {
          await updateProfile(firebaseUser, {
            displayName: editingName,
          });
        }

        // Update email in Firebase (may require re-authentication)
        if (editingEmail !== firebaseUser.email) {
          await updateEmail(firebaseUser, editingEmail);
        }
      }

      // Update backend profile
      const response = await fetch(
        `${
          process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000"
        }/api/users/${user.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${await firebaseUser.getIdToken()}`,
          },
          body: JSON.stringify({
            name: editingName,
            email: editingEmail,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (errorData.error) {
          throw new Error(errorData.error);
        }
        throw new Error("Failed to update profile");
      }

      // Refresh user profile data in AuthContext and localStorage
      try {
        console.log("Settings: Refreshing user profile after update...");
        await refreshUserProfile();
        console.log("Settings: Profile refresh completed successfully");
      } catch (refreshError) {
        console.warn(
          "Failed to refresh user profile, but update was successful:",
          refreshError
        );
        // Don't throw here - the update was successful, just refresh failed
      }

      showToast({
        type: "success",
        message: "Profile updated successfully!",
      });

      setIsEditModalVisible(false);
    } catch (error: any) {
      console.error("Error updating profile:", error);

      let errorMessage = "Failed to update profile";
      if (error?.code === "auth/requires-recent-login") {
        errorMessage = "Please sign in again to change your email";
      } else if (error?.code === "auth/email-already-in-use") {
        errorMessage = "This email is already in use";
      } else if (error?.code === "auth/invalid-email") {
        errorMessage = "Please enter a valid email address";
      } else if (error?.message === "Email is already in use") {
        errorMessage = "This email is already registered to another account";
      } else if (error?.message) {
        errorMessage = error.message;
      }

      showToast({
        type: "error",
        message: errorMessage,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Settings
        </Text>
        <View style={styles.headerButtonPlaceholder} />
      </View>

      <ScrollView
        style={styles.scrollContent}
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
            onPress={openEditModal}
            disabled={isAnonymous}
          >
            <Feather
              name="edit-2"
              size={18}
              color={isAnonymous ? colors.border : colors.secondary}
            />
          </TouchableOpacity>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.statNumber, { color: colors.primary }]}>
              {statsLoading ? "-" : stats.streak_count}
            </Text>
            <Text style={[styles.statLabel, { color: colors.secondary }]}>
              Streak
            </Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.statNumber, { color: colors.primary }]}>
              {statsLoading ? "-" : stats.total_devotionals_completed}
            </Text>
            <Text style={[styles.statLabel, { color: colors.secondary }]}>
              Devotionals
            </Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.statNumber, { color: colors.primary }]}>
              {statsLoading ? "-" : stats.days_active_30d}
            </Text>
            <Text style={[styles.statLabel, { color: colors.secondary }]}>
              Days Active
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
        {/* <View style={styles.section}>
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
        </View> */}

        {/* Account Section */}
        {/* <View style={styles.section}>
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
        </View> */}

        {/* Support Section */}
        {/* <View style={styles.section}>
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
        </View> */}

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

      {/* Profile Edit Modal */}
      <Modal
        visible={isEditModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={closeEditModal}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.surface }]}
          >
            <View
              style={[styles.modalHeader, { borderBottomColor: colors.border }]}
            >
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Edit Profile
              </Text>
              <TouchableOpacity onPress={closeEditModal} disabled={isSaving}>
                <Feather name="x" size={24} color={colors.secondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={[styles.fieldLabel, { color: colors.text }]}>
                Full Name
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.background,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                value={editingName}
                onChangeText={setEditingName}
                placeholder="Enter your full name"
                placeholderTextColor={colors.secondary}
                editable={!isSaving}
              />

              <Text style={[styles.fieldLabel, { color: colors.text }]}>
                Email Address
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.background,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                value={editingEmail}
                onChangeText={setEditingEmail}
                placeholder="Enter your email address"
                placeholderTextColor={colors.secondary}
                keyboardType="email-address"
                autoCapitalize="none"
                editable={!isSaving}
              />
            </View>

            <View
              style={[styles.modalFooter, { borderTopColor: colors.border }]}
            >
              <TouchableOpacity
                style={[
                  styles.cancelButton,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
                onPress={closeEditModal}
                disabled={isSaving}
              >
                <Text style={[styles.cancelButtonText, { color: colors.text }]}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.saveButton,
                  { backgroundColor: colors.primary },
                  isSaving && { opacity: 0.7 },
                ]}
                onPress={handleSaveProfile}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text style={styles.saveButtonText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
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
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.85)", // Darker overlay for better visibility
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 20, // Slightly more rounded for better visual separation
    padding: 0,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8, // Increased shadow for better depth
    },
    shadowOpacity: 0.5, // Stronger shadow
    shadowRadius: 16, // Larger shadow blur
    elevation: 10, // Higher elevation on Android
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255, 255, 255, 0.1)", // Subtle border for definition
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    // borderBottomColor will be set dynamically in the component
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  modalBody: {
    padding: 20,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 8,
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    // borderTopColor will be set dynamically in the component
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
    // backgroundColor and borderColor will be set dynamically
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: "500",
  },
  saveButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  saveButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
    marginHorizontal: 16,
  },
  headerButtonPlaceholder: {
    width: 40,
  },
  scrollContent: {
    flex: 1,
  },
});
