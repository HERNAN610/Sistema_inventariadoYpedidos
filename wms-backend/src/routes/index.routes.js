const express = require('express');

const router = express.Router();
const moduleRoutes = [
    ['/auth', require('./auth.routes')],
    ['/products', require('./product.routes')],
    ['/categories', require('./category.routes')],
    ['/suppliers', require('./supplier.routes')],
    ['/stock', require('./stock.routes')],
    ['/orders', require('./order.routes')],
    ['/dashboard', require('./dashboard.routes')],
];

router.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

for (const [path, moduleRouter] of moduleRoutes) {
    router.use(path, moduleRouter);
}

module.exports = router;
