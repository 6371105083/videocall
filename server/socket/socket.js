function socketHandler(io) {
    io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  //notify others when a user joins
  socket.on('join-room', (roomId) => {
    socket.join(roomId);
    console.log(`User ${socket.id} joined room ${roomId}`);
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

  //notify when someone leaves
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

}

module.exports = socketHandler;