const express = require('express')
const router = express.Router()
const authMiddleware = require('../middlewares/auth')
const appointmentController = require('../controllers/appointmentController')

router.use(authMiddleware)
router.get('/today', appointmentController.getTodayAppointments)
router.get('/', appointmentController.getAppointments)
router.get('/:id', appointmentController.getAppointmentById)
router.post('/', appointmentController.createAppointment)
router.patch('/:id/confirm', appointmentController.confirmAppointment)
router.patch('/:id/cancel', appointmentController.cancelAppointment)
router.patch('/:id/complete', appointmentController.completeAppointment)

module.exports = router