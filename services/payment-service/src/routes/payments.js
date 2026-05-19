const express = require('express');
const { pool } = require('../config/database');
const { producer } = require('../config/kafka');

const router = express.Router();

router.post('/payments', async (req, res) => {
    const { orderId, customerId, amount, method = 'CARD' } = req.body;

    if (!orderId || !customerId || !amount) {
        return res.status(400).json({ error: 'orderId, customerId and amount are required' });
    }

    try {
        const result = await pool.query(
            `INSERT INTO payments (order_id, customer_id, amount, method, status, transaction_id)
             VALUES ($1, $2, $3, $4, 'COMPLETED', $5)
             RETURNING *`,
            [orderId, customerId, amount, method, `txn_${Date.now()}`]
        );

        const payment = result.rows[0];

        await producer.send({
            topic: 'payment.completed',
            messages: [{
                key: String(orderId),
                value: JSON.stringify({
                    orderId,
                    paymentId: payment.id,
                    status: payment.status,
                    amount: payment.amount,
                }),
            }],
        });

        res.status(201).json(payment);
    } catch (err) {
        console.error('Create payment error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.get('/payments/:orderId', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1',
            [req.params.orderId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Payment not found for order' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error('Get payment error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.post('/payments/:id/refund', async (req, res) => {
    try {
        const result = await pool.query(
            `UPDATE payments
             SET status = 'REFUNDED', updated_at = NOW()
             WHERE id = $1
             RETURNING *`,
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Payment not found' });
        }

        const payment = result.rows[0];

        await producer.send({
            topic: 'payment.refunded',
            messages: [{
                key: String(payment.order_id),
                value: JSON.stringify({
                    orderId: payment.order_id,
                    paymentId: payment.id,
                    status: payment.status,
                    amount: payment.amount,
                }),
            }],
        });

        res.json(payment);
    } catch (err) {
        console.error('Refund payment error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
