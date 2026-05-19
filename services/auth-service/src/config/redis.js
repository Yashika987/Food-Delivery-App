const { createClient } = require('redis');

let redisClient;

async function connectRedis() {
    redisClient = createClient({
        socket: {
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT) || 6379,
        },
    });

    redisClient.on('error', (err) => console.error('Redis error:', err));

    await redisClient.connect();
    console.log('Redis connected successfully');
}

function getRedisClient() {
    return redisClient;
}

module.exports = { connectRedis, getRedisClient };
