const express = require('express');
const pool = require('../config/db');

const router = express.Router();

router.get('/', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, description, amount, category, expense_date, created_at
            FROM expenses
            ORDER BY expense_date DESC, created_at DESC
        `);

        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Failed to retrieve expenses:', error.message);

        res.status(500).json({
            error: 'Failed to retrieve expenses'
        });
    }
});

module.exports = router;