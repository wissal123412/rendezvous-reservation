const express = require('express')
const router  = express.Router()
const auth    = require('../middlewares/auth')
const c       = require('../controllers/customerController')

router.use(auth)

// Providers
router.get('/provider-types',              c.getProviderTypes)
router.get('/cities',                      c.getCities)
router.get('/providers',                   c.getProviders)
router.get('/providers/:providerId',       c.getProviderDetail)
router.get('/providers/:providerId/slots', c.getProviderSlots)

// Réservation
router.post('/book', c.bookAppointment)

// Mes RDV
router.get('/appointments',                          c.getMyAppointments)
router.patch('/appointments/:id/cancel',             c.cancelMyAppointment)
router.get('/appointments/:id/reschedule-slots',     c.getRescheduleSlots)
router.patch('/appointments/:id/reschedule',         c.rescheduleAppointment)

// Avis
router.post('/ratings', c.submitRating)

// Favoris
router.get('/favorites',                  c.getFavorites)
router.post('/favorites/:providerId',     c.addFavorite)
router.delete('/favorites/:providerId',   c.removeFavorite)

module.exports = router