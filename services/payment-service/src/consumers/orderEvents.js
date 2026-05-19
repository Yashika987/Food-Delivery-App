const { consumer } = require('../config/kafka');
const { pool } = require('../config/database');

async function startOrderEventsConsumer() {
    await consumer.subscribe({ topic: 'order.placed', fromBeginning: false });
    await consumer.subscribe({ topic: 'order.cancelled', fromBeginning: false });

    await consumer.run({
        eachMessage: async ({ topic, message }) => {
            try {
                const event = JSON.parse(message.value.toString());

                if (topic === 'order.placed') {
                    await pool.query(
                        `INSERT INTO payments (order_id, customer_id, amount, method, status, transaction_id)
                         VALUES ($1, $2, $3, 'CARD', 'COMPLETED', $4)
                         ON CONFLICT DO NOTHING`,
                        [event.orderId, event.customerId, event.totalAmount, `evt_txn_${Date.now()}`]
                    );
                }

                if (topic === 'order.cancelled') {
                    await pool.query(
                        `UPDATE payments
                         SET status = 'REFUNDED', updated_at = NOW()
                         WHERE order_id = $1`,
                        [event.orderId]
                    );
                }
            } catch (err) {
                console.error('Order event processing error:', err);
            }
        },
    });

    console.log('Payment consumer subscribed to order events');
}

module.exports = { startOrderEventsConsumer };
