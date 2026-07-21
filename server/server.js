const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173", "https://videocall-eosin-two.vercel.app"], // add your vercel url
    methods: ["GET", "POST"],
    credentials: true
  }
});

app.use(express.static('public'));

const roomMessages = new Map();

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join-room', (roomId) => {
    socket.join(roomId);
    const history = roomMessages.get(roomId) || [];
    socket.emit('room-history', history);
    console.log(`User ${socket.id} joined room ${roomId}`);
  });

  socket.on('chat-message', (payload) => {
    const roomId = payload.roomId;
    const history = roomMessages.get(roomId) || [];
    history.push(payload);
    roomMessages.set(roomId, history);
    io.to(roomId).emit('chat-message', payload);
    console.log('Chat payload received:', payload);
  });

  socket.on('typing', ({ roomId, userName, isTyping }) => {
    socket.to(roomId).emit('typing', { roomId, userName, isTyping });
  });

  socket.on('offer', (data) => {
    socket.to(data.roomId).emit('offer', { offer: data.offer, from: socket.id });
  });

  socket.on('answer', (data) => {
    socket.to(data.roomId).emit('answer', { answer: data.answer, from: socket.id });
  });

  socket.on('ice-candidate', (data) => {
    socket.to(data.roomId).emit('ice-candidate', { candidate: data.candidate, from: socket.id });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});