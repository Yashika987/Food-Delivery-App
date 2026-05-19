const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

async function testConnection() {
    const client = await pool.connect();
    try {
        await client.query('SELECT NOW()');
        console.log('Payment PostgreSQL connected successfully');
    } finally {
        client.release();
    }
}

module.exports = { pool, testConnection };
