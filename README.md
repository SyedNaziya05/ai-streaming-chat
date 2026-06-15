# ⚡ AI Streaming Chat (SSE)

A real-time AI chat application built using **Node.js, Express, and Gemini API**, featuring **Server-Sent Events (SSE)** for live token-by-token response streaming.



## 🚀 GitHub Repository
https://github.com/SyedNaziya05/ai-streaming-chat



## 🧠 About the Project
This project demonstrates how to build a real-time AI chat system where responses are streamed instead of waiting for the full output.  
It uses **Server-Sent Events (SSE)** to deliver AI-generated text progressively.



## 🛠️ Tech Stack
- Node.js
- Express.js
- Gemini API (Google AI)
- Server-Sent Events (SSE)
- JavaScript (Frontend + Backend)



## ✨ Features
- ⚡ Real-time AI response streaming
- 💬 Conversation-based chat flow
- 🔗 Gemini API integration
- 📡 SSE-based backend streaming
- 🧩 Lightweight and scalable architecture



## 📁 Project Structure
```
/server
├── controllers
├── routes
├── services
├── config
├── models
frontend/
.env
server.js
package.json
```



## ⚙️ Installation
```bash
git clone https://github.com/SyedNaziya05/ai-streaming-chat
cd ai-streaming-chat
npm install
```



▶️ Run Locally
```bash
npm start
```



🔐 Environment Variables
Create a .env file:
```bash
GEMINI_API_KEY=your_api_key_here
PORT=5000
```



📡 How It Works
1. User sends a message  
2. Backend creates a conversation  
3. Gemini API generates response  
4. SSE streams response token-by-token  
5. Frontend updates UI live  



## 📸 Architecture
Frontend → Express Server → Gemini API → SSE Stream → Frontend UI


👨‍💻 Author
Syed Naziya