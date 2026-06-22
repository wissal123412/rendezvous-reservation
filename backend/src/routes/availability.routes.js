const express    = require('express')
const router     = express.Router()
const auth       = require('../middlewares/auth')
const ctrl       = require('../controllers/availabilityController')

router.use(auth)

// ── Disponibilités staff ──────────────────────────────────────────────────────
// IMPORTANT : routes spécifiques AVANT /:id
router.get('/all-slots',  ctrl.getAllSlots)
router.get('/slots',      ctrl.getAvailableSlots)
router.get('/',           ctrl.getAvailabilities)
router.post('/',          ctrl.createAvailability)
router.put('/:id',        ctrl.updateAvailability)
router.delete('/:id',     ctrl.deleteAvailability)

// ── Fermetures du salon (par site) ────────────────────────────────────────────
router.get('/closures',        ctrl.getLocationClosures)
router.post('/closures',       ctrl.createLocationClosure)
router.delete('/closures/:id', ctrl.deleteLocationClosure)

module.exports = router