const express    = require('express')
const router     = express.Router()
const auth       = require('../middlewares/auth')
const ctrl       = require('../controllers/staffController')

router.use(auth)

router.get('/',    ctrl.getStaff)
router.post('/',   ctrl.createStaff)
router.put('/:id', ctrl.updateStaff)
router.delete('/:id', ctrl.deleteStaff)

// Services du staff
router.get('/:id/services',                ctrl.getStaffServices)
router.post('/:id/services',               ctrl.addStaffService)
router.delete('/:id/services/:serviceId',  ctrl.removeStaffService)

// Resources du staff (many-to-many)
router.get('/:id/resources',               ctrl.getStaffResources)
router.post('/:id/resources',              ctrl.addStaffResource)
router.delete('/:id/resources/:resourceId',ctrl.removeStaffResource)
router.put('/:id/resources/sync',          ctrl.syncStaffResources)

module.exports = router