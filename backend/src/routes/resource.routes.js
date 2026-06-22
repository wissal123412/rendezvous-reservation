const express = require('express')
const router  = express.Router()
const authMiddleware     = require('../middlewares/auth')
const resourceController = require('../controllers/resourceController')

router.use(authMiddleware)

router.get('/',    resourceController.getResources)
router.post('/',   resourceController.createResource)
router.put('/:id', resourceController.updateResource)
router.delete('/:id', resourceController.deleteResource)

module.exports = router