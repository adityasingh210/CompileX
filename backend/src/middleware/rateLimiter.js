const redisClient = require('../config/redis');

const rateLimiter = ({ keyPrefix, windowSize, limit }) => {
  return async (req, res, next) => {
    try {
      // admin trusted hai, skip
      if (req.user?.role === 'admin') {
        return next();
      }

      // userId primary identifier (auth route hai), IP sirf fallback
      const identifier = req.user?._id?.toString() || req.ip;
      const key = `${keyPrefix}:${identifier}`;

      const currentTime = Math.floor(Date.now() / 1000);
      const windowStart = currentTime - windowSize;

      // 1. purane entries hatao
      await redisClient.zRemRangeByScore(key, 0, windowStart);

      // 2. count karo
      const count = await redisClient.zCard(key);

      if (count >= limit) {
        const ttl = await redisClient.ttl(key);
        return res.status(429).json({
          message: 'Too many requests. Please slow down.',
          retryAfter: ttl > 0 ? ttl : windowSize
        });
      }

      // 3. naya request add karo
      await redisClient.zAdd(key, {
        score: currentTime,
        value: `${currentTime}-${Math.random()}`
      });

      // 4. expiry set karo
      await redisClient.expire(key, windowSize);

      next();
    } catch (err) {
      console.error('Rate limiter error:', err);
      next();
    }
  };
};

module.exports = rateLimiter;