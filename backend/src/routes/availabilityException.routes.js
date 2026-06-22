const express = require('express')
const router = express.Router()
const authMiddleware = require('../middlewares/auth')
const {
  getExceptions,
  createException,
  deleteException
} = require('../controllers/availabilityExceptionController')

router.get('/',       authMiddleware, getExceptions)
router.post('/',      authMiddleware, createException)
router.delete('/:id', authMiddleware, deleteException)

module.exports = router