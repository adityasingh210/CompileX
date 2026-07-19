const { Server } = require('socket.io');
const { createClient } = require('redis');
const jwt = require('jsonwebtoken');
const cookie = require("cookie");

let io;

const initSocket = async (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
  });

  // Har socket connection pe user verify karo 
  io.use((socket, next) => {
    try {
     const cookies =cookie.parseCookie(socket.handshake.headers.cookie || "");
    const token = cookies.token;
    if (!token) {
      return next(new Error("Unauthorized"));
    }
      const decoded = jwt.verify(token, process.env.JWT_KEY);
      socket.userId = decoded._id;
      next();
    } catch (err) {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('subscribe:submission', async (submissionId) => {
      const Submission = require('../models/submission');
      const submission = await Submission.findById(submissionId).select('userId').lean();

      if (!submission || submission.userId.toString() !== socket.userId) {
        socket.emit('error', 'Not authorized for this submission');
        return;
      }
      socket.join(`submission:${submissionId}`);
    });

    socket.on('unsubscribe:submission', (submissionId) => {
      socket.leave(`submission:${submissionId}`);
    });
  });
  const subClient = createClient({
    username: "default",
    password: process.env.REDIS_PASS,
    socket: {
      host: "redis-10404.c98.us-east-1-4.ec2.cloud.redislabs.com",
      port: 10404,
      family: 4,
}});

subClient.on("error", (err) => {
  console.error("Socket Redis Error:", err);
});

console.log("Connecting Socket Redis...");
await subClient.connect();
console.log("Socket Redis Connected");
  await subClient.subscribe('submission-events', (message) => {
    try {
      const { room, event, payload } = JSON.parse(message);
      io.to(room).emit(event, payload);
    } catch (err) {
      console.error('[socket] Failed to process redis message:', err);
    }
  });

  console.log('[socket] Subscribed to Redis channel "submission-events".');

  return io;
};

module.exports = { initSocket };