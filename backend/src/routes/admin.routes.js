const express = require('express')
const router  = express.Router()
const authMiddleware  = require('../middlewares/auth')
const adminController = require('../controllers/adminController')

const isAdmin = (req, res, next) => {
  if (req.user.role !== 'superadmin' && req.user.role !== 'super_admin') {
    return res.status(403).json({ message: 'Accès refusé' })
  }
  next()
}

router.use(authMiddleware)
router.use(isAdmin)

// Dashboard
router.get('/stats', adminController.getStats)

// Prestataires
router.get('/providers',                    adminController.getProviders)
router.get('/providers/:id/detail',         adminController.getProviderDetail)
router.patch('/providers/:id/toggle',       adminController.toggleProvider)
router.patch('/providers/:id/commission',   adminController.updateProviderCommission)

module.exports = router