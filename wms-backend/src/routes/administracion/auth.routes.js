const express = require('express');
const authController = require('../../controllers/administracion/auth/auth.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { validateLogin } = require('../../validators/administracion/auth/login.validator');

const router = express.Router();

router.post('/login', validateLogin, authController.login);
router.get('/me', requireAuth, authController.getCurrentUser);

module.exports = router;
