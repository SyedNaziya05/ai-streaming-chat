console.log("SERVER FILE LOADED");

const dns = require("dns");
dns.setServers(["1.1.1.1", "8.8.8.8"]);

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

const connectDB = require("./config/db");

dotenv.config();

connectDB();

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

app.get("/", (req, res) => {
  res.send("Server Running");
});

// TEMPORARY TEST ROUTE
// app.post("/chat", (req, res) => {
//   res.json({
//     message: "DIRECT ROUTE WORKING"
//   });
// });

// Your actual routes
app.use("/chat", require("./routes/chatRoutes"));

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});