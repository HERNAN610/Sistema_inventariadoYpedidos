require('dotenv').config();

const cors = require('cors');
const express = require('express');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');

const errorHandler = require('./middlewares/error.middleware');
const apiRoutes = require('./routes/index.route');

const app = express();

app.use(helmet());
const allowedOrigins = [
    'http://localhost:5500',
    'http://127.0.0.1:5500'
];

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error('Origen no permitido por CORS.'));
    }
}));
app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
}));
app.use(express.json({ limit: '1mb' }));

app.use('/api', apiRoutes);
app.use((req, res, next) => {
    const error = new Error('Ruta no encontrada.');
    error.status = 404;
    next(error);
});
app.use(errorHandler);

if (require.main === module) {
    const port = Number(process.env.PORT || 3000);
    app.listen(port, () => {
        console.log(`API disponible en http://localhost:${port}`);
    });
}

module.exports = app;
