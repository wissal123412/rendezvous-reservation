const express = require('express')
const router = express.Router()

// Middleware de sécurité JWT
const authMiddleware = require('../middlewares/auth')

// Controller avec toutes les fonctions
const serviceController = require('../controllers/serviceController')

// Toutes les routes sont protégées par JWT
router.use(authMiddleware)

// GET /api/services → récupérer tous les services
router.get('/', serviceController.getServices)

// POST /api/services → créer un nouveau service
router.post('/', serviceController.createService)

// PUT /api/services/:id → modifier un service
// :id = l'identifiant du service dans l'URL
router.put('/:id', serviceController.updateService)

// DELETE /api/services/:id → désactiver un service
router.delete('/:id', serviceController.deleteService)

module.exports = router