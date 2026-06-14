const jwt = require('jsonwebtoken');
const Message = require('../models/Message');

const MAX_MESSAGE_LENGTH = 5000;
const VALID_ROOM_FORMAT = /^[a-zA-Z0-9_-]{1,100}$/;

module.exports = (io) => {
  const onlineUsers = new Map();

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;

      if (!token) {
        return next(new Error('Authentication required'));
      }

      if (!process.env.JWT_SECRET) {
        console.error('JWT_SECRET not configured');
        return next(new Error('Server configuration error'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (!decoded.id || !decoded.username) {
        return next(new Error('Invalid token payload'));
      }

      socket.user = decoded;
      next();
    } catch (error) {
      const message = error.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';
      next(new Error(message));
    }
  });

  io.on('connection', (socket) => {
    const { id: userId, username } = socket.user;
    console.log(`🟢 ${username} connected (${socket.id})`);

    onlineUsers.set(userId, socket.id);
    io.emit('onlineUsers', Array.from(onlineUsers.keys()));

    socket.on('joinRoom', (room, callback) => {
      try {
        if (!room || typeof room !== 'string' || !VALID_ROOM_FORMAT.test(room)) {
          const err = { message: 'Invalid room name' };
          if (callback) callback(err);
          return;
        }

        socket.join(room);
        console.log(`${username} joined room ${room}`);
        socket.to(room).emit('userJoined', { username, userId });

        if (callback) callback(null);
      } catch (error) {
        console.error(`Join room error for ${username}:`, error.message);
        if (callback) callback({ message: 'Failed to join room' });
      }
    });

    socket.on('leaveRoom', (room, callback) => {
      try {
        if (!room || typeof room !== 'string' || !VALID_ROOM_FORMAT.test(room)) {
          if (callback) callback({ message: 'Invalid room name' });
          return;
        }

        socket.leave(room);
        console.log(`${username} left room ${room}`);
        socket.to(room).emit('userLeft', { username, userId });

        if (callback) callback(null);
      } catch (error) {
        console.error(`Leave room error for ${username}:`, error.message);
        if (callback) callback({ message: 'Failed to leave room' });
      }
    });

    socket.on('typing', ({ room }) => {
      try {
        if (!room || typeof room !== 'string' || !VALID_ROOM_FORMAT.test(room)) {
          return;
        }
        socket.to(room).emit('typing', { username, userId });
      } catch (error) {
        console.error(`Typing error for ${username}:`, error.message);
      }
    });

    socket.on('stopTyping', ({ room }) => {
      try {
        if (!room || typeof room !== 'string' || !VALID_ROOM_FORMAT.test(room)) {
          return;
        }
        socket.to(room).emit('stopTyping', { username, userId });
      } catch (error) {
        console.error(`Stop typing error for ${username}:`, error.message);
      }
    });

    socket.on('chatMessage', async ({ room, text }, callback) => {
      try {
        if (!room || typeof room !== 'string' || !VALID_ROOM_FORMAT.test(room)) {
          const err = { message: 'Invalid room name' };
          if (callback) callback(err);
          return;
        }

        if (!text || typeof text !== 'string') {
          const err = { message: 'Message must be a string' };
          if (callback) callback(err);
          return;
        }

        const trimmedText = text.trim();
        if (!trimmedText) {
          const err = { message: 'Message cannot be empty' };
          if (callback) callback(err);
          return;
        }

        if (trimmedText.length > MAX_MESSAGE_LENGTH) {
          const err = { message: `Message exceeds ${MAX_MESSAGE_LENGTH} character limit` };
          if (callback) callback(err);
          return;
        }

        const message = await Message.create({
          room,
          sender: userId,
          text: trimmedText,
        });

        await message.populate('sender', 'username');

        if (!message.sender) {
          throw new Error('Failed to populate sender');
        }

        const payload = {
          _id: message._id,
          room: message.room,
          text: message.text,
          sender: {
            _id: message.sender._id,
            username: message.sender.username,
          },
          createdAt: message.createdAt,
        };

        io.to(room).emit('newMessage', payload);

        if (callback) callback(null, { success: true, messageId: message._id });
      } catch (error) {
        console.error(`Message error for ${username}:`, error.message);
        const err = { message: error.message || 'Failed to send message' };
        if (callback) callback(err);
      }
    });

    socket.on('disconnect', () => {
      try {
        console.log(`🔴 ${username} disconnected (${socket.id})`);
        onlineUsers.delete(userId);
        io.emit('onlineUsers', Array.from(onlineUsers.keys()));
      } catch (error) {
        console.error(`Disconnect error for ${username}:`, error.message);
      }
    });

    socket.on('error', (error) => {
      console.error(`Socket error for ${username}:`, error);
    });
  });
};
