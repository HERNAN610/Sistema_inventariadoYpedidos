
const express = require('express');

const router = express.Router();

// Endpoint de comprobación del estado de la API
router.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        message: 'API funcionando correctamente'
    });
});

module.exports = router;
