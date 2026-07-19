const { createClient }  = require('redis');

const redisClient = createClient({
    username: 'default',
    password: process.env.REDIS_PASS,
    socket: {
       host: 'redis-10404.c98.us-east-1-4.ec2.cloud.redislabs.com',
        port: 10404,
        family: 4
    }
});
module.exports = redisClient;