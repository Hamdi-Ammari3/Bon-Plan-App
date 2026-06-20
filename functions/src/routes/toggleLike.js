const express = require("express");
const router = express.Router();
const admin = require("firebase-admin");

const db = admin.firestore();

router.post("/", async (req, res) => {
  const { userId, postId } = req.body;

  try {
    // 🔐 Basic validation
    if (!userId || !postId) {
      return res.status(400).json({ error: "Missing userId or postId" });
    }

    // 🔒 Ensure phone format (Tunisia example)
    if (!userId.startsWith("+216")) {
      return res.status(400).json({ error: "Invalid userId format" });
    }

    const userRef = db.collection("users").doc(userId);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      return res.status(404).json({ error: "User not found" });
    }

    const userData = userSnap.data();
    const likedPosts = Array.isArray(userData.liked_posts)
      ? userData.liked_posts
      : [];

    let liked;
    let updatedLikes;

    if (likedPosts.includes(postId)) {
      // ❌ Unlike
      updatedLikes = likedPosts.filter(id => id !== postId);
      liked = false;
    } else {
      // ❤️ Like
      updatedLikes = [...likedPosts, postId];
      liked = true;
    }

    await userRef.update({
      liked_posts: updatedLikes
    });

    return res.json({ liked });

  } catch (error) {
    console.error("toggleLike error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
