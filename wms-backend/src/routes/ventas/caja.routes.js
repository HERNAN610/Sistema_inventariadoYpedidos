const express = require('express');
const cajaController = require('../../controllers/ventas/caja.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');

const router = express.Router();

router.get(
    '/',
    requireAuth,
    authorize('cajas.listar'),
    cajaController.listCajas,
);

module.exports = router;
