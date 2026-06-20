const functions = require("firebase-functions");
const admin = require("firebase-admin");
const express = require("express");
const cors = require("cors");

admin.initializeApp();
const app = express();

app.use(cors({ origin: true }));
app.use(express.json());

// ROUTES
app.use("/toggleLike", require("./src/routes/toggleLike"));
app.use("/createOrder", require("./src/routes/createOrder"));

exports.api = functions.https.onRequest(app);
