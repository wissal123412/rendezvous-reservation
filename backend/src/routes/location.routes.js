const express = require('express')
const router = express.Router()
const authMiddleware = require('../middlewares/auth')
const locationController = require('../controllers/locationController')

// Toutes les routes sont protégées
router.use(authMiddleware)

// GET /api/locations → voir tous les sites
router.get('/', locationController.getLocations)

// POST /api/locations → créer un site
router.post('/', locationController.createLocation)

// PUT /api/locations/:id → modifier un site
router.put('/:id', locationController.updateLocation)

// DELETE /api/locations/:id → désactiver un site
router.delete('/:id', locationController.deleteLocation)

module.exports = router