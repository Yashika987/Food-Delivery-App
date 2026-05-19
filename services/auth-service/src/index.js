const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { pool, testConnection } = require('./config/database');
const { connectRedis } = require('./config/redis');
const authRoutes = require('./routes/auth');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());

// Health check
app.get('/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({ status: 'ok', service: 'auth-service' });
    } catch (err) {
        res.status(503).json({ status: 'error', message: err.message });
    }
});

// Routes
app.use('/', authRoutes);

// Start server
async function start() {
    try {
        await testConnection();
        await connectRedis();
        app.listen(PORT, () => {
            console.log(`Auth Service running on port ${PORT}`);
        });
    } catch (err) {
        console.error('Failed to start Auth Service:', err);
        process.exit(1);
    }
}

start();
