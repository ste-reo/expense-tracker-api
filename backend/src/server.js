
require('dotenv').config();

const express = require('express');
const pool = require('./config/db');

const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json());

const expensesRouter = require('./routes/expenses');
app.use('/expenses', expensesRouter);

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'healthy',
        message: 'Expense Tracker API is running'
    });
});

app.get('/health/db', async (req, res) => {
    try {
        await pool.query('SELECT 1');

        res.status(200).json({
            status: 'healthy',
            database: 'connected'
        });
    } catch (error) {
        console.error('Database health check failed:', error.message);

        res.status(503).json({
            status: 'unhealthy',
            database: 'disconnected'
        });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
