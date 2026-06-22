const express = require('express')
const router = express.Router()
const authMiddleware = require('../middlewares/auth')
const paymentController = require('../controllers/paymentController')

router.use(authMiddleware)
router.get('/stats', paymentController.getPaymentStats)
router.get('/invoices', paymentController.getInvoices)
router.get('/invoices/:invoiceId/payments', paymentController.getPaymentsByInvoice)
router.post('/invoices', paymentController.createInvoice)
router.post('/payments', paymentController.createPayment)

module.exports = router