const express = require("express");

const {
  createChat,
  streamResponse,
  getConversation
} = require("../controllers/chatController");

const router = express.Router();

router.post("/", createChat);
router.get("/:id/stream", streamResponse);
router.get("/:id", getConversation);

module.exports = router;