import React from "react";
import { View, Text, TouchableOpacity, Alert } from "react-native";
import { useAuth } from "@/contexts/AuthContext";
import { auth } from "@/config/firebase";
import { publicDevotionalInteractionService } from "@/services/publicDevotionalInteractionService";

export default function AuthTestComponent() {
  const { user } = useAuth();

  const testAuth = async () => {
    console.log("=== AUTH TEST ===");
    console.log("useAuth user:", user ? `${user.email} (${user.id})` : "null");
    console.log(
      "Firebase currentUser:",
      auth.currentUser
        ? `${auth.currentUser.email} (${auth.currentUser.uid})`
        : "null"
    );

    if (auth.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        console.log("Token available:", !!token);
        console.log(
          "Token first 50 chars:",
          token ? token.substring(0, 50) + "..." : "No token"
        );

        // Test the service authentication
        const isAuth =
          await publicDevotionalInteractionService.isUserAuthenticated();
        console.log("Service authentication check:", isAuth);

        // Test the like API directly
        const response = await fetch(
          "http://localhost:3000/api/devotionals/public/1/stats"
        );
        const statsData = await response.json();
        console.log("Stats API (no auth):", statsData);

        // Test authenticated endpoint
        try {
          const likeResponse =
            await publicDevotionalInteractionService.getLikeStatus(1);
          console.log("Like status API (auth required):", likeResponse);
        } catch (error) {
          console.log("Like status API error:", error);
        }
      } catch (error) {
        console.error("Token error:", error);
      }
    }

    Alert.alert("Auth Test", "Check console logs for details");
  };

  return (
    <View style={{ padding: 20 }}>
      <TouchableOpacity
        onPress={testAuth}
        style={{ backgroundColor: "#007AFF", padding: 15, borderRadius: 8 }}
      >
        <Text style={{ color: "white", textAlign: "center", fontSize: 16 }}>
          Test Authentication
        </Text>
      </TouchableOpacity>

      <Text style={{ marginTop: 10, fontSize: 14 }}>
        useAuth: {user ? `✅ ${user.email}` : "❌ No user"}
      </Text>
      <Text style={{ fontSize: 14 }}>
        Firebase:{" "}
        {auth.currentUser ? `✅ ${auth.currentUser.email}` : "❌ No user"}
      </Text>
    </View>
  );
}
