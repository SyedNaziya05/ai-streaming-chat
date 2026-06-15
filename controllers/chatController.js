const Conversation = require("../models/Conversation");

console.log("CHAT CONTROLLER LOADED");

// Create conversation
exports.createChat = async (req, res) => {
  try {
    const { message } = req.body;
    const conversation = await Conversation.create({
      messages: [{ role: "user", content: message }],
    });
    res.status(201).json({ conversationId: conversation._id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Stream response using OpenRouter
exports.streamResponse = async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const userMessages = conversation.messages.filter(m => m.role === "user");
    const lastMessage = userMessages[userMessages.length - 1].content;

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify({
        model: "openrouter/free",
        stream: true,
        messages: [{ role: "user", content: lastMessage }],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error("OpenRouter Error:", err);
      res.write(`event: end\ndata: done\n\n`);
      res.end();
      return;
    }

    let fullText = "";
    let stopped = false;
    req.on("close", () => { stopped = true; });

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      if (stopped) break;
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split("\n");

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const text = parsed?.choices?.[0]?.delta?.content;
            if (text) {
              fullText += text;
              const words = text.split(" ");
              for (const word of words) {
                if (word.trim()) {
                  res.write(`data: ${word}\n\n`);
                }
              }
            }
          } catch (e) { /* skip */ }
        }
      }
    }

    if (!stopped && fullText) {
      await Conversation.findByIdAndUpdate(req.params.id, {
        $push: {
          messages: { role: "assistant", content: fullText },
        },
      });
    }

    res.write(`event: end\ndata: done\n\n`);
    res.end();

  } catch (error) {
    console.error("Error:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message });
    } else {
      res.write(`event: end\ndata: done\n\n`);
      res.end();
    }
  }
};

// Get conversation history
exports.getConversation = async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    res.json(conversation);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};