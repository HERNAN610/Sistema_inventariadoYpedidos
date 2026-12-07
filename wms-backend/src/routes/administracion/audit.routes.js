const express = require('express');
const auditController = require('../../controllers/administracion/audit/audit.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authorize } = require('../../middlewares/authorization.middleware');
const { validateListAuditsQuery } = require('../../validators/administracion/audit/audit.validator');

const router = express.Router();

// GET /api/auditorias - Listar auditorías (solo lectura)
router.get(
    '/',
    requireAuth,
    authorize('auditorias.listar'),
    validateListAuditsQuery,
    auditController.listAudits
);

module.exports = router;
