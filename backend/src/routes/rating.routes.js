const express = require('express')
const router = express.Router()
const authMiddleware = require('../middlewares/auth')
const ratingController = require('../controllers/ratingController')

router.use(authMiddleware)
router.get('/stats', ratingController.getReputationStats)
router.get('/', ratingController.getRatings)
router.patch('/:id/publish', ratingController.publishRating)
router.patch('/:id/unpublish', ratingController.unpublishRating)

module.exports = router