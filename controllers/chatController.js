const Conversation = require("../models/Conversation");

console.log("CHAT CONTROLLER LOADED");

// Groq models to try, in order. Groq's free tier is far more reliable
// than OpenRouter's shared free pool, so this should rarely need fallback.
const FREE_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
];

// Calls Groq with a given model. Returns the fetch response.
async function callOpenRouter(model, chatHistory) {
  return fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      stream: true,
      messages: chatHistory,
    }),
  });
}

// Tries each model in FREE_MODELS in order. If a model is rate-limited (429),
// it waits the suggested retry time (or a short default) and retries that
// same model once before moving to the next model in the list.
async function getStreamingResponse(chatHistory) {
  for (const model of FREE_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await callOpenRouter(model, chatHistory);

      if (response.ok) {
        return { response, model };
      }

      const errText = await response.text();
      console.error(`OpenRouter error (model: ${model}, attempt: ${attempt + 1}):`, errText);

      if (response.status === 429 && attempt === 0) {
        // Try to read the suggested wait time from the error body, default to 5s
        let waitMs = 5000;
        try {
          const parsed = JSON.parse(errText);
          const retrySec = parsed?.error?.metadata?.retry_after_seconds;
          if (retrySec) waitMs = Math.ceil(retrySec) * 1000;
        } catch (e) { /* use default */ }

        console.log(`Rate limited on ${model}, waiting ${waitMs}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, waitMs));
        continue; // retry same model once
      }

      // For 404 or a second failure, break out and try the next model
      break;
    }
  }
  return { response: null, model: null };
}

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

    // IMPORTANT: send the FULL conversation history, not just the last message.
    // This is what gives the AI "memory" of earlier messages in the chat.
    const chatHistory = conversation.messages.map(m => ({
      role: m.role,
      content: m.content,
    }));

    const { response, model } = await getStreamingResponse(chatHistory);

    if (!response) {
      console.error("All free models failed or were rate-limited.");
      res.write(`data: Sorry, the AI service is busy right now. Please try again in a moment.\n\n`);
      res.write(`event: end\ndata: done\n\n`);
      res.end();
      return;
    }

    console.log(`Using model: ${model}`);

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