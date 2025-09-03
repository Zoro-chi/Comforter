import express from "express";
import { QueryTypes } from "sequelize";
import { sequelize } from "../db/pg/connection";
import { RequestAuthourizer, AuthenticatedRequest } from "../middleware/auth";

interface StatsResult {
  likes: number;
  comments: number;
}

interface CommentResult {
  id: number;
  devotional_id: number;
  user_id: string;
  display_name: string;
  content: string;
  created_at: string;
}

const router = express.Router();

// Get stats (likes and comments count) for a devotional
router.get("/:id/stats", async (req, res) => {
  const devotionalId = req.params.id;

  try {
    const stats = (await sequelize.query(
      `SELECT 
        (SELECT COUNT(*)::int FROM public_devotional_likes WHERE devotional_id = :devotionalId) AS likes,
        (SELECT COUNT(*)::int FROM public_devotional_comments WHERE devotional_id = :devotionalId) AS comments`,
      {
        replacements: { devotionalId },
        type: QueryTypes.SELECT,
      }
    )) as StatsResult[];

    res.json({
      devotionalId: parseInt(devotionalId),
      likes: stats[0]?.likes || 0,
      comments: stats[0]?.comments || 0,
    });
  } catch (error) {
    console.error("Error fetching devotional stats:", error);
    res.status(500).json({ error: "Failed to fetch stats" });
  }
});

// Check if user has liked a devotional (no auth required - frontend handles it)
router.get("/:id/like-status", async (req, res) => {
  const devotionalId = req.params.id;
  const userId = req.query.userId as string;

  if (!userId) {
    return res.json({ liked: false }); // Return false if no user ID provided
  }

  try {
    const result = await sequelize.query(
      `SELECT id FROM public_devotional_likes WHERE devotional_id = :devotionalId AND user_id = :userId`,
      {
        replacements: { devotionalId, userId },
        type: QueryTypes.SELECT,
      }
    );

    res.json({
      liked: result.length > 0,
    });
  } catch (error) {
    console.error("Error checking like status:", error);
    res.status(500).json({ error: "Failed to check like status" });
  }
});

// Toggle like for a devotional (no auth required - frontend handles it)
router.post("/:id/like", async (req, res) => {
  const devotionalId = req.params.id;
  const { userId, displayName } = req.body;

  if (!userId) {
    return res.status(400).json({ error: "User ID is required" });
  }

  try {
    // Check if user has already liked
    const existingLike = await sequelize.query(
      `SELECT id FROM public_devotional_likes WHERE devotional_id = :devotionalId AND user_id = :userId`,
      {
        replacements: { devotionalId, userId },
        type: QueryTypes.SELECT,
      }
    );

    let liked = false;

    if (existingLike.length > 0) {
      // Remove like
      await sequelize.query(
        `DELETE FROM public_devotional_likes WHERE devotional_id = :devotionalId AND user_id = :userId`,
        {
          replacements: { devotionalId, userId },
          type: QueryTypes.DELETE,
        }
      );
      liked = false;
    } else {
      // Add like
      await sequelize.query(
        `INSERT INTO public_devotional_likes (devotional_id, user_id) VALUES (:devotionalId, :userId)`,
        {
          replacements: { devotionalId, userId },
          type: QueryTypes.INSERT,
        }
      );
      liked = true;
    }

    // Get updated stats
    const stats = (await sequelize.query(
      `SELECT 
        (SELECT COUNT(*)::int FROM public_devotional_likes WHERE devotional_id = :devotionalId) AS likes,
        (SELECT COUNT(*)::int FROM public_devotional_comments WHERE devotional_id = :devotionalId) AS comments`,
      {
        replacements: { devotionalId },
        type: QueryTypes.SELECT,
      }
    )) as StatsResult[];

    // TODO: Emit real-time update via WebSocket
    // if (req.app.locals.io) {
    //   req.app.locals.io.to(`devotional_${devotionalId}`).emit("devotional_stats", {
    //     devotionalId: parseInt(devotionalId),
    //     likes: stats[0]?.likes || 0,
    //     comments: stats[0]?.comments || 0
    //   });
    // }

    res.json({
      devotionalId: parseInt(devotionalId),
      liked,
      likes: stats[0]?.likes || 0,
      comments: stats[0]?.comments || 0,
    });
  } catch (error) {
    console.error("Error toggling like:", error);
    res.status(500).json({ error: "Failed to toggle like" });
  }
});

// Get comments for a devotional
router.get("/:id/comments", async (req, res) => {
  const devotionalId = req.params.id;
  const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
  const offset = parseInt(req.query.offset as string) || 0;

  try {
    const comments = (await sequelize.query(
      `SELECT 
        id, 
        devotional_id, 
        user_id, 
        display_name, 
        content, 
        created_at
       FROM public_devotional_comments
       WHERE devotional_id = :devotionalId
       ORDER BY created_at DESC
       LIMIT :limit OFFSET :offset`,
      {
        replacements: { devotionalId, limit, offset },
        type: QueryTypes.SELECT,
      }
    )) as CommentResult[];

    // Get total count
    const totalCount = (await sequelize.query(
      `SELECT COUNT(*)::int AS total FROM public_devotional_comments WHERE devotional_id = :devotionalId`,
      {
        replacements: { devotionalId },
        type: QueryTypes.SELECT,
      }
    )) as { total: number }[];

    res.json({
      comments,
      total: totalCount[0]?.total || 0,
      limit,
      offset,
    });
  } catch (error) {
    console.error("Error fetching comments:", error);
    res.status(500).json({ error: "Failed to fetch comments" });
  }
});

// Post a comment (no auth required - frontend handles it)
router.post("/:id/comments", async (req, res) => {
  const devotionalId = req.params.id;
  const { userId, displayName, content } = req.body;

  if (!userId) {
    return res.status(400).json({ error: "User ID is required" });
  }

  if (!content || content.trim().length === 0) {
    return res.status(400).json({ error: "Comment content cannot be empty" });
  }

  if (content.length > 1000) {
    return res
      .status(400)
      .json({ error: "Comment too long (max 1000 characters)" });
  }

  const finalDisplayName = displayName || "Anonymous User";

  try {
    // Insert comment
    const result = await sequelize.query(
      `INSERT INTO public_devotional_comments (devotional_id, user_id, display_name, content)
       VALUES (:devotionalId, :userId, :displayName, :content)
       RETURNING id, devotional_id, user_id, display_name, content, created_at`,
      {
        replacements: {
          devotionalId,
          userId,
          displayName: finalDisplayName,
          content: content.trim(),
        },
        type: QueryTypes.INSERT,
      }
    );

    const newComment = (result as any)[0][0];

    // Get updated stats
    const stats = (await sequelize.query(
      `SELECT 
        (SELECT COUNT(*)::int FROM public_devotional_likes WHERE devotional_id = :devotionalId) AS likes,
        (SELECT COUNT(*)::int FROM public_devotional_comments WHERE devotional_id = :devotionalId) AS comments`,
      {
        replacements: { devotionalId },
        type: QueryTypes.SELECT,
      }
    )) as StatsResult[];

    // TODO: Emit real-time updates via WebSocket
    // if (req.app.locals.io) {
    //   req.app.locals.io.to(`devotional_${devotionalId}`).emit("new_comment", {
    //     devotionalId: parseInt(devotionalId),
    //     comment: newComment
    //   });
    //   req.app.locals.io.to(`devotional_${devotionalId}`).emit("devotional_stats", {
    //     devotionalId: parseInt(devotionalId),
    //     likes: stats[0]?.likes || 0,
    //     comments: stats[0]?.comments || 0
    //   });
    // }

    res.status(201).json({
      comment: newComment,
      likes: stats[0]?.likes || 0,
      comments: stats[0]?.comments || 0,
    });
  } catch (error) {
    console.error("Error posting comment:", error);
    res.status(500).json({ error: "Failed to post comment" });
  }
});

// Delete a comment
router.delete("/:id/comments/:commentId", async (req, res) => {
  const devotionalId = req.params.id;
  const commentId = req.params.commentId;
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: "User ID is required" });
  }

  try {
    // Check if the comment exists and belongs to the user
    const existingComment = (await sequelize.query(
      `SELECT * FROM public_devotional_comments WHERE id = :commentId AND devotional_id = :devotionalId AND user_id = :userId`,
      {
        replacements: { commentId, devotionalId, userId },
        type: QueryTypes.SELECT,
      }
    )) as CommentResult[];

    if (existingComment.length === 0) {
      return res
        .status(404)
        .json({
          error: "Comment not found or you don't have permission to delete it",
        });
    }

    // Delete the comment
    await sequelize.query(
      `DELETE FROM public_devotional_comments WHERE id = :commentId AND user_id = :userId`,
      {
        replacements: { commentId, userId },
        type: QueryTypes.DELETE,
      }
    );

    // Get updated stats
    const stats = (await sequelize.query(
      `SELECT 
        (SELECT COUNT(*)::int FROM public_devotional_likes WHERE devotional_id = :devotionalId) AS likes,
        (SELECT COUNT(*)::int FROM public_devotional_comments WHERE devotional_id = :devotionalId) AS comments`,
      {
        replacements: { devotionalId },
        type: QueryTypes.SELECT,
      }
    )) as StatsResult[];

    res.json({
      message: "Comment deleted successfully",
      likes: stats[0]?.likes || 0,
      comments: stats[0]?.comments || 0,
    });
  } catch (error) {
    console.error("Error deleting comment:", error);
    res.status(500).json({ error: "Failed to delete comment" });
  }
});

export default router;
