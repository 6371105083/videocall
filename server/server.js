const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const dotenv =  require("dotenv");
const cookieParser = require('cookie-parser');
const cors = require('cors');
const socketHandler = require("./socket/socket")
const sequelize =  require("./config/db")
const User = require("./models/User")

dotenv.config();

//create the express app
const app = express();

// Configures middleware (JSON, cookies, CORS).
app.use(express.json());
app.use(cookieParser());

// For Express HTTP requests
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "https://videocall-eosin-two.vercel.app",
    ],
    credentials: true,
  })
);

//create the socket io server For Socket.IO connections
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173", "https://videocall-eosin-two.vercel.app"], // add your vercel url
    methods: ["GET", "POST"],
    credentials: true
  }
});

app.use(express.static('public'));

//connect the route
const authRoutes = require("./routes/authRoutes");

app.use("/api/auth", authRoutes);


// Initialize Socket.IO events
socketHandler(io);

const PORT = process.env.PORT || 3000;

//Connects to PostgreSQL using squelize
sequelize
  .authenticate()
  .then(async () => {
    console.log("✅ Database connected successfully");

    await sequelize.sync();
    console.log("✅ Database synced");

    server.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ Database connection failed:", err);
  });
