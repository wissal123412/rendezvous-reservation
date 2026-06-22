const express = require('express')
const router = express.Router()
const authMiddleware = require('../middlewares/auth')
const notificationController = require('../controllers/notificationController')

router.use(authMiddleware)

router.get('/provider',      notificationController.getProviderNotifications)
router.get('/customer',      notificationController.getCustomerNotifications)
router.patch('/:id/read',    notificationController.markAsRead)
router.patch('/read-all',    notificationController.markAllAsRead)

module.exports = router