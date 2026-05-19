const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { pool, testConnection } = require('./config/database');
const { connectKafka } = require('./config/kafka');
const { startOrderEventsConsumer } = require('./consumers/orderEvents');
const paymentRoutes = require('./routes/payments');

const app = express();
const PORT = process.env.PORT || 3004;

app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());

app.get('/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({ status: 'ok', service: 'payment-service' });
    } catch (err) {
        res.status(503).json({ status: 'error', message: err.message });
    }
});

app.use('/', paymentRoutes);

async function start() {
    try {
        await testConnection();
        await connectKafka();
        await startOrderEventsConsumer();

        app.listen(PORT, () => {
            console.log(`Payment Service running on port ${PORT}`);
        });
    } catch (err) {
        console.error('Failed to start Payment Service:', err);
        process.exit(1);
    }
}

start();
