const jwt = require('jsonwebtoken');
const Message = require('../models/Message');

module.exports = (io) => {
  const onlineUsers = new Map();

  /**
   * Socket Authentication Middleware
   */
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded;
      next();
    } catch (error) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`🟢 ${socket.user.username} connected`);

    // Track online users
    onlineUsers.set(socket.user.id, socket.id);
    io.emit('onlineUsers', Array.from(onlineUsers.keys()));

    /**
     * Join Room
     */
    socket.on('joinRoom', (room) => {
      if (!room) return;
      socket.join(room);
      console.log(`${socket.user.username} joined room ${room}`);
    });

    /**
     * Leave Room
     */
    socket.on('leaveRoom', (room) => {
      if (!room) return;
      socket.leave(room);
      console.log(`${socket.user.username} left room ${room}`);
    });

    /**
     * Typing Indicator
     */
    socket.on('typing', ({ room }) => {
      socket.to(room).emit('typing', { username: socket.user.username });
    });

    socket.on('stopTyping', ({ room }) => {
      socket.to(room).emit('stopTyping', { username: socket.user.username });
    });

    /**
     * Send Message
     */
    socket.on('chatMessage', async ({ room, text }) => {
      try {
        if (!room || !text || !text.trim()) {
          return;
        }

        const message = await Message.create({
          room,
          sender: socket.user.id,
          text: text.trim(),
        });

        await message.populate('sender', 'username');


        const payload = {
          _id: message._id,
          room: message.room,
          text: message.text,
          sender: message.sender,
          createdAt: message.createdAt,
        };

        io.to(room).emit('newMessage', payload);
      } catch (error) {
        console.error('Message Error:', error);
        socket.emit('errorMessage', { message: 'Failed to send message' });
      }
    });

    /**
     * Disconnect
     */
    socket.on('disconnect', () => {
      console.log(`🔴 ${socket.user.username} disconnected`);
      onlineUsers.delete(socket.user.id);
      io.emit('onlineUsers', Array.from(onlineUsers.keys()));
    });
  });
};