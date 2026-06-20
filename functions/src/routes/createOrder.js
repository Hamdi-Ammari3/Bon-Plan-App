const express = require("express");
const router = express.Router();
const admin = require("firebase-admin");

const db = admin.firestore();

router.post("/", async (req, res) => {
  try {
    const {userId,postId,quantity,address} = req.body;

    if (!userId || !postId || !quantity || !address) {
      return res.status(400).json({ error: "Missing fields" });
    }

    // 🔍 Load post
    const postRef = db.collection("posts").doc(postId);
    const postSnap = await postRef.get();

    if (!postSnap.exists) {
      return res.status(404).json({ error: "Post not found" });
    }

    const post = postSnap.data();

    if (!post.isActive || post.canceled) {
      return res.status(400).json({ error: "Offer not active" });
    }

    // 💰 Calculate price safely
    let unitPrice = null;
    let totalPrice = null;

    if (post.discount_type === "price") {
      unitPrice = Number(post.new_price);
      totalPrice = unitPrice * Number(quantity);
    }

    // 🧾 Create order
    const orderRef = db.collection("orders").doc();

    await orderRef.set({
      post_id: postId,
      shop_id: post.shop_id,
      shop_name: post.shop_name,
      user_id: userId,
      prod_name: post.prod_name,
      discount_type: post.discount_type,
      unit_price: unitPrice,
      percentage: post.percentage || null,
      quantity: Number(quantity),
      total_price: totalPrice,
      delivery_address: address,
      status: "pending",
      created_at: admin.firestore.FieldValue.serverTimestamp(),
      updated_at: admin.firestore.FieldValue.serverTimestamp(),
    });

    return res.json({
      success: true,
      orderId: orderRef.id,
    });

  } catch (err) {
    console.error("Create order error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
