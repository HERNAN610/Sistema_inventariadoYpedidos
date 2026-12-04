const cors = require('cors');
const express = require('express');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');

const errorHandler = require('./middlewares/error.middleware');
const notFoundHandler = require('./middlewares/notFound.middleware');
const apiRoutes = require('./routes/index.routes');

const app = express();

app.use(helmet());

const corsOrigins = new Set((process.env.CORS_ORIGIN || 'http://localhost:5500')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean));

if (process.env.NODE_ENV !== 'production') {
    corsOrigins.add('http://127.0.0.1:5500');
    corsOrigins.add('http://127.0.0.1:5501');
}

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || corsOrigins.has(origin)) {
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
    handler(req, res) {
        return res.status(429).json({
            success: false,
            message: 'Demasiadas solicitudes. Intente nuevamente más tarde.',
            errors: [],
        });
    },
}));

app.use(express.json({
    limit: (() => {
        const jsonLimit = String(process.env.JSON_LIMIT || '1mb').trim();
        return jsonLimit || '1mb';
    })(),
}));

app.use('/api', apiRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
