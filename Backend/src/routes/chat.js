// src/routes/chat.js

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

const Message = require('../models/Message');
const verifyToken = require('../middleware/auth');

const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m'
};
/**
 * GET /api/chat/rooms/:roomId/messages
 *
 * Query Params:
 * ?page=1
 * ?limit=50
 */
router.get('/rooms/:roomId/messages', verifyToken, async (req, res) => {
  try {
    const { roomId } = req.params;

    if (!roomId || !mongoose.Types.ObjectId.isValid(roomId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid room ID is required'
      });
    }

    const rawPage = parseInt(req.query.page, 10);
    const rawLimit = parseInt(req.query.limit, 10);

    const page = Number.isNaN(rawPage) ? 1 : Math.max(rawPage, 1);
    const limit = Number.isNaN(rawLimit) ? 50 : Math.min(Math.max(rawLimit, 1), 100);

    const skip = (page - 1) * limit;

    const [messages, totalMessages] = await Promise.all([
      Message.find({ room: roomId })
        .populate('sender', 'username')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Message.countDocuments({ room: roomId })
    ]);

    console.info(`${colors.green}Fetched ${messages.length} messages for room ${roomId}${colors.reset}`);

    return res.status(200).json({
      success: true,
      room: roomId,
      page,
      limit,
      totalMessages,
      totalPages: Math.ceil(totalMessages / limit),
      messages: messages.reverse()
    });
  } catch (error) {
    console.error(`${colors.red}Fetch Messages Error:${colors.reset}`, error);

    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;

