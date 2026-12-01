require('dotenv').config();

const cors = require('cors');
const express = require('express');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');

const pool = require('./config/db');
const errorHandler = require('./middlewares/error.middleware');
const notFoundHandler = require('./middlewares/notFound.middleware');
const apiRoutes = require('./routes/index.routes');

const app = express();

app.use(helmet());

const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5500')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || corsOrigins.includes(origin)) {
            return callback(null, true);
        }

        const error = new Error('Origen no permitido por CORS.');
        error.statusCode = 403;
        return callback(error);
    },
}));

app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
}));

app.use(express.json({
    limit: process.env.MAX_FILE_SIZE
        ? `${Math.ceil(Number(process.env.MAX_FILE_SIZE) / 1024)}kb`
        : '1mb',
}));

apiRoutes.get('/health', async (req, res, next) => {
    try {
        await pool.query('SELECT 1');
        return res.status(200).json({
            status: 'ok',
            database: 'connected',
        });
    } catch (error) {
        return res.status(503).json({
            status: 'degraded',
            database: 'disconnected',
        });
    }
});

app.use('/api', apiRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
