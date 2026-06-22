const express = require('express')
const router = express.Router()
const authMiddleware = require('../middlewares/auth')
const providerController = require('../controllers/providerController')

router.use(authMiddleware)

router.get('/stats', providerController.getStats)
router.get('/appointments/today', providerController.getTodayAppointments)
router.get('/appointments', providerController.getAllAppointments)
router.get('/commission-info', providerController.getMyCommission)

module.exports = router