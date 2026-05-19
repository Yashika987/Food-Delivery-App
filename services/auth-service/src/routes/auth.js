const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { getRedisClient } = require('../config/redis');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// Validation rules
const registerValidation = [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('name').trim().notEmpty(),
    body('role').isIn(['CUSTOMER', 'RESTAURANT_OWNER', 'DRIVER']),
];

const loginValidation = [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
];

// Generate tokens
function generateAccessToken(user) {
    return jwt.sign(
        { id: user.id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRY || '15m' }
    );
}

function generateRefreshToken() {
    return uuidv4();
}

// POST /register
router.post('/register', registerValidation, async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { email, password, name, role, phone, address } = req.body;

    try {
        // Check if user exists
        const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ error: 'Email already registered' });
        }

        // Hash password
        const saltRounds = 10;
        const passwordHash = await bcrypt.hash(password, saltRounds);

        // Insert user
        const result = await pool.query(
            `INSERT INTO users (email, password_hash, role, name, phone, address) 
             VALUES ($1, $2, $3, $4, $5, $6) 
             RETURNING id, email, role, name, phone, address, created_at`,
            [email, passwordHash, role, name, phone || null, address || null]
        );

        const user = result.rows[0];

        // Generate tokens
        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken();

        // Store refresh token
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
        await pool.query(
            'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
            [user.id, refreshToken, expiresAt]
        );

        res.status(201).json({
            user,
            accessToken,
            refreshToken,
        });
    } catch (err) {
        console.error('Registration error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// POST /login
router.post('/login', loginValidation, async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
        const result = await pool.query(
            'SELECT id, email, password_hash, role, name, phone, address FROM users WHERE email = $1 AND is_active = true',
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const user = result.rows[0];

        // Verify password
        const validPassword = await bcrypt.compare(password, user.password_hash);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Generate tokens
        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken();

        // Store refresh token
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await pool.query(
            'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
            [user.id, refreshToken, expiresAt]
        );

        const { password_hash, ...userWithoutPassword } = user;
        res.json({
            user: userWithoutPassword,
            accessToken,
            refreshToken,
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// POST /refresh
router.post('/refresh', async (req, res) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
        return res.status(400).json({ error: 'Refresh token required' });
    }

    try {
        const result = await pool.query(
            `SELECT rt.*, u.email, u.role, u.name 
             FROM refresh_tokens rt 
             JOIN users u ON rt.user_id = u.id 
             WHERE rt.token = $1 AND rt.expires_at > NOW()`,
            [refreshToken]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid or expired refresh token' });
        }

        const tokenData = result.rows[0];

        // Delete old refresh token
        await pool.query('DELETE FROM refresh_tokens WHERE token = $1', [refreshToken]);

        // Generate new tokens
        const newAccessToken = generateAccessToken(tokenData);
        const newRefreshToken = generateRefreshToken();

        // Store new refresh token
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await pool.query(
            'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
            [tokenData.user_id, newRefreshToken, expiresAt]
        );

        res.json({
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
        });
    } catch (err) {
        console.error('Token refresh error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /me
router.get('/me', verifyToken, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT id, email, role, name, phone, address, created_at, updated_at FROM users WHERE id = $1',
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error('Get profile error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// PUT /me
router.put('/me', verifyToken, async (req, res) => {
    const { name, phone, address } = req.body;

    try {
        const result = await pool.query(
            `UPDATE users SET name = COALESCE($1, name), phone = COALESCE($2, phone), 
             address = COALESCE($3, address), updated_at = NOW() 
             WHERE id = $4 
             RETURNING id, email, role, name, phone, address, updated_at`,
            [name, phone, address, req.user.id]
        );

        res.json(result.rows[0]);
    } catch (err) {
        console.error('Update profile error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// POST /logout
router.post('/logout', verifyToken, async (req, res) => {
    try {
        // Delete all refresh tokens for this user
        await pool.query('DELETE FROM refresh_tokens WHERE user_id = $1', [req.user.id]);

        // Add access token to Redis blacklist
        const redis = getRedisClient();
        if (redis) {
            const token = req.headers.authorization.split(' ')[1];
            await redis.set(`blacklist:${token}`, '1', { EX: 900 }); // 15 min expiry
        }

        res.json({ message: 'Logged out successfully' });
    } catch (err) {
        console.error('Logout error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
