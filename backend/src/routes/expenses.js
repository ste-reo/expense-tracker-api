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

router.post('/', async (req, res) => {
    const { description, amount, category, expense_date } = req.body || {};
    const trimmedDescription = typeof description === 'string'
        ? description.trim()
        : '';
    const trimmedCategory = typeof category === 'string'
        ? category.trim()
        : '';
    const trimmedExpenseDate = typeof expense_date === 'string'
        ? expense_date.trim()
        : '';
    const numericAmount =
        typeof amount === 'number'
            ? amount
            : typeof amount === 'string' && amount.trim() !== ''
                ? Number(amount)
                : NaN;
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmedExpenseDate);
    const validExpenseDate = dateMatch !== null && (() => {
        const year = Number(dateMatch[1]);
        const month = Number(dateMatch[2]);
        const day = Number(dateMatch[3]);
        const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
        const daysInMonth = [
            31,
            leapYear ? 29 : 28,
            31,
            30,
            31,
            30,
            31,
            31,
            30,
            31,
            30,
            31
        ];

        return year >= 1 &&
            month >= 1 &&
            month <= 12 &&
            day >= 1 &&
            day <= daysInMonth[month - 1];
    })();
    if (
        trimmedDescription === '' ||
        trimmedCategory === '' ||
        !validExpenseDate ||
        !Number.isFinite(numericAmount) ||
        numericAmount <= 0
    ) {
        return res.status(400).json({
            error: 'Invalid input'
        });
    }

    try {
        const result = await pool.query(`
            INSERT INTO expenses (description, amount, category, expense_date)
            VALUES ($1, $2, $3, $4)
            RETURNING id, description, amount, category, expense_date, created_at
        `, [trimmedDescription, numericAmount, trimmedCategory, trimmedExpenseDate]);

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Failed to create expense:', error.message);

        res.status(500).json({
            error: 'Failed to create expense'
        });
    }
});

const isValidExpenseId = (id) => {
    if (!/^[1-9]\d*$/.test(id)) {
        return false;
    }

    try {
        return BigInt(id) <= 9223372036854775807n;
    } catch (error) {
        return false;
    }
};

router.put('/:id', async (req, res) => {
    const { id } = req.params;

    if (!isValidExpenseId(id)) {
        return res.status(400).json({
            error: 'Invalid expense ID'
        });
    }

    const { description, amount, category, expense_date } = req.body || {};
    const trimmedDescription = typeof description === 'string'
        ? description.trim()
        : '';
    const trimmedCategory = typeof category === 'string'
        ? category.trim()
        : '';
    const trimmedExpenseDate = typeof expense_date === 'string'
        ? expense_date.trim()
        : '';
    const numericAmount =
        typeof amount === 'number'
            ? amount
            : typeof amount === 'string' && amount.trim() !== ''
                ? Number(amount)
                : NaN;
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmedExpenseDate);
    const validExpenseDate = dateMatch !== null && (() => {
        const year = Number(dateMatch[1]);
        const month = Number(dateMatch[2]);
        const day = Number(dateMatch[3]);
        const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
        const daysInMonth = [
            31,
            leapYear ? 29 : 28,
            31,
            30,
            31,
            30,
            31,
            31,
            30,
            31,
            30,
            31
        ];

        return year >= 1 &&
            month >= 1 &&
            month <= 12 &&
            day >= 1 &&
            day <= daysInMonth[month - 1];
    })();

    if (
        trimmedDescription === '' ||
        trimmedCategory === '' ||
        !validExpenseDate ||
        !Number.isFinite(numericAmount) ||
        numericAmount <= 0
    ) {
        return res.status(400).json({
            error: 'Invalid input'
        });
    }

    try {
        const result = await pool.query(`
            UPDATE expenses
            SET description = $1,
                amount = $2,
                category = $3,
                expense_date = $4
            WHERE id = $5
            RETURNING id, description, amount, category, expense_date, created_at
        `, [trimmedDescription, numericAmount, trimmedCategory, trimmedExpenseDate, id]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Expense not found'
            });
        }

        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Failed to update expense:', error.message);

        res.status(500).json({
            error: 'Failed to update expense'
        });
    }
});

router.delete('/:id', async (req, res) => {
    const { id } = req.params;

    if (!isValidExpenseId(id)) {
        return res.status(400).json({
            error: 'Invalid expense ID'
        });
    }

    try {
        const result = await pool.query(
            'DELETE FROM expenses WHERE id = $1 RETURNING id',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Expense not found'
            });
        }

        res.status(204).send();
    } catch (error) {
        console.error('Failed to delete expense:', error.message);

        res.status(500).json({
            error: 'Failed to delete expense'
        });
    }
});

module.exports = router;
