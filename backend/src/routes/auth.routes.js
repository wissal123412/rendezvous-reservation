const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

// Provider
router.post('/provider/register', authController.registerProvider);
router.post('/provider/login', authController.loginProvider);

// Customer
router.post('/customer/register', authController.registerCustomer);
router.post('/customer/login', authController.loginCustomer);

// Admin - login seulement
router.post('/admin/login', authController.loginAdmin);

module.exports = router;