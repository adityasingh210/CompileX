require('dotenv').config();
const { createClient } = require('redis');

let pubClient;

const initPublisher = async () => {
  pubClient = createClient({
  username: "default",
  password: process.env.REDIS_PASS,
  socket: {
    host: "redis-10404.c98.us-east-1-4.ec2.cloud.redislabs.com",
    port: 10404,
    family: 4
  },
});
  await pubClient.connect();
  return pubClient;
};

// room, event, payload leke ek generic publish helper
const publishSubmissionEvent = async (room, event, payload) => {
  if (!pubClient) throw new Error('Redis publisher not initialized');
  await pubClient.publish('submission-events', JSON.stringify({ room, event, payload }));
};

module.exports = { initPublisher, publishSubmissionEvent };