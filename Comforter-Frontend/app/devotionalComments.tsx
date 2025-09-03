import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter, useLocalSearchParams, Stack } from "expo-router";
import { AntDesign } from "@expo/vector-icons";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  publicDevotionalInteractionService,
  Comment,
} from "@/services/publicDevotionalInteractionService";

export default function DevotionalCommentsScreen() {
  const router = useRouter();
  const { devotionalId } = useLocalSearchParams();
  const { colors } = useTheme();
  const { user, firebaseUser } = useAuth();
  const { showToast } = useToast();

  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [posting, setPosting] = useState(false);
  const [commentsCount, setCommentsCount] = useState(0);

  const devotionalIdNum =
    typeof devotionalId === "string"
      ? devotionalId
      : String(devotionalId || "");

  // Format relative time
  const formatRelativeTime = (dateString: string) => {
    const now = new Date();
    const commentDate = new Date(dateString);
    const diffInSeconds = Math.floor(
      (now.getTime() - commentDate.getTime()) / 1000
    );

    if (diffInSeconds < 60) return "Just now";
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400)
      return `${Math.floor(diffInSeconds / 3600)}h ago`;
    if (diffInSeconds < 2592000)
      return `${Math.floor(diffInSeconds / 86400)}d ago`;

    return commentDate.toLocaleDateString();
  };

  const loadComments = async (isRefresh = false) => {
    if (!devotionalIdNum) return;

    try {
      if (isRefresh) setRefreshing(true);

      const data = await publicDevotionalInteractionService.getComments(
        devotionalIdNum,
        50
      );
      setComments(data.comments);
      setCommentsCount(data.comments.length);
    } catch (error) {
      console.error("Error loading comments:", error);
      showToast({
        type: "error",
        message: "Failed to load comments",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handlePostComment = async () => {
    if (!user) {
      showToast({
        type: "warning",
        message: "Please sign in to comment on devotionals",
      });
      return;
    }

    if (!newComment.trim()) {
      showToast({
        type: "warning",
        message: "Comment cannot be empty",
      });
      return;
    }

    if (newComment.length > 1000) {
      showToast({
        type: "warning",
        message: "Comments cannot exceed 1000 characters",
      });
      return;
    }

    setPosting(true);
    try {
      const response = await publicDevotionalInteractionService.addComment(
        devotionalIdNum,
        newComment.trim(),
        user?.name || undefined
      );

      // Add new comment to the top of the list
      setComments((prev) => [response.comment, ...prev]);
      setCommentsCount(response.commentsCount);
      setNewComment("");

      showToast({
        type: "success",
        message: "Comment posted successfully!",
      });
    } catch (error) {
      console.error("Error posting comment:", error);
      showToast({
        type: "error",
        message: `Failed to post comment: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      });
    } finally {
      setPosting(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (!user || !devotionalIdNum) return;

    console.log("Delete comment requested:", commentId);
    console.log("Current firebaseUser:", firebaseUser?.uid);

    // Show confirmation toast with delete action
    showToast({
      type: "warning",
      title: "Delete Comment",
      message: "Are you sure you want to delete this comment?",
      duration: 6000, // Give more time for user to decide
      action: {
        label: "Delete",
        onPress: async () => {
          console.log("Delete button pressed in toast");
          try {
            console.log(
              "Attempting to delete comment:",
              commentId,
              "for user:",
              firebaseUser?.uid
            );
            const result =
              await publicDevotionalInteractionService.deleteComment(
                devotionalIdNum,
                commentId
              );

            console.log("Delete service returned:", result);

            // Remove the comment from local state
            setComments((prevComments) =>
              prevComments.filter((comment) => comment.id !== commentId)
            );
            setCommentsCount((prev) => prev - 1);

            console.log("Comment deleted successfully");
            showToast({
              type: "success",
              message: "Comment deleted successfully",
            });
          } catch (error) {
            console.error("Error deleting comment:", error);
            showToast({
              type: "error",
              message: `Failed to delete comment: ${
                error instanceof Error ? error.message : "Unknown error"
              }`,
            });
          }
        },
      },
    });
  };

  useEffect(() => {
    loadComments();
  }, [devotionalIdNum]);

  const renderComment = (comment: Comment) => {
    const isOwnComment = firebaseUser && comment.user_id === firebaseUser.uid;

    return (
      <View
        key={comment.id}
        style={[styles.commentCard, { backgroundColor: colors.surface }]}
      >
        <View style={styles.commentHeader}>
          <Text style={[styles.displayName, { color: colors.text }]}>
            {comment.display_name}
          </Text>
          <View style={styles.commentHeaderRight}>
            <Text style={[styles.commentTime, { color: colors.secondary }]}>
              {formatRelativeTime(comment.created_at)}
            </Text>
            {isOwnComment && (
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => handleDeleteComment(comment.id)}
              >
                <AntDesign
                  name="delete"
                  size={16}
                  color={colors.error || "#ef4444"}
                />
              </TouchableOpacity>
            )}
          </View>
        </View>
        <Text style={[styles.commentContent, { color: colors.text }]}>
          {comment.content}
        </Text>
      </View>
    );
  };
  return (
    <>
      <Stack.Screen
        options={{
          title: `Comments (${commentsCount})`,
          headerShown: true,
        }}
      />

      <KeyboardAvoidingView
        style={[styles.container, { backgroundColor: colors.background }]}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {/* Comments List */}
        <ScrollView
          style={styles.commentsContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadComments(true)}
            />
          }
        >
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.text }]}>
                Loading comments...
              </Text>
            </View>
          ) : comments.length === 0 ? (
            <View style={styles.emptyContainer}>
              <AntDesign name="message1" size={48} color={colors.secondary} />
              <Text style={[styles.emptyText, { color: colors.secondary }]}>
                No comments yet
              </Text>
              <Text style={[styles.emptySubtext, { color: colors.secondary }]}>
                Be the first to share your thoughts!
              </Text>
            </View>
          ) : (
            <>{comments.map(renderComment)}</>
          )}
        </ScrollView>

        {/* Comment Input */}
        <View
          style={[styles.inputContainer, { backgroundColor: colors.surface }]}
        >
          {user ? (
            <>
              <TextInput
                style={[
                  styles.commentInput,
                  {
                    backgroundColor: colors.background,
                    color: colors.text,
                    borderColor: colors.secondary,
                  },
                ]}
                placeholder="Share your thoughts..."
                placeholderTextColor={colors.secondary}
                value={newComment}
                onChangeText={setNewComment}
                multiline
                maxLength={1000}
                editable={!posting}
              />
              <Text
                style={[styles.characterCount, { color: colors.secondary }]}
              >
                {newComment.length}/1000
              </Text>
              <TouchableOpacity
                style={[
                  styles.postButton,
                  {
                    backgroundColor: newComment.trim()
                      ? colors.primary
                      : colors.secondary,
                    opacity: posting ? 0.6 : 1,
                  },
                ]}
                onPress={handlePostComment}
                disabled={posting || !newComment.trim()}
              >
                {posting ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <Text style={styles.postButtonText}>Post</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <View style={styles.signInPrompt}>
              <Text style={[styles.signInText, { color: colors.text }]}>
                Sign in to join the conversation
              </Text>
              <TouchableOpacity
                style={[
                  styles.signInButton,
                  { backgroundColor: colors.primary },
                ]}
                onPress={() => router.push("/auth")}
              >
                <Text style={styles.signInButtonText}>Sign In</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  commentsContainer: {
    flex: 1,
    padding: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 100,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    marginTop: 8,
    textAlign: "center",
  },
  commentCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  commentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  commentHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  deleteButton: {
    padding: 4,
    marginLeft: 8,
  },
  displayName: {
    fontSize: 14,
    fontWeight: "600",
  },
  commentTime: {
    fontSize: 12,
  },
  commentContent: {
    fontSize: 16,
    lineHeight: 22,
  },
  inputContainer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E5E5",
  },
  commentInput: {
    minHeight: 40,
    maxHeight: 120,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 8,
  },
  characterCount: {
    fontSize: 12,
    textAlign: "right",
    marginBottom: 8,
  },
  postButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 20,
    alignSelf: "flex-end",
    minWidth: 60,
    alignItems: "center",
  },
  postButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  signInPrompt: {
    alignItems: "center",
    paddingVertical: 20,
  },
  signInText: {
    fontSize: 16,
    marginBottom: 12,
  },
  signInButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 20,
  },
  signInButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
});
