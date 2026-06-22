const express    = require('express')
const router     = express.Router()
const auth       = require('../middlewares/auth')
const chatCtrl   = require('../controllers/chatController')

// Session — auth optionnel (visiteur peut aussi chatter)
const optionalAuth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return next()
  try {
    const jwt  = require('jsonwebtoken')
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.user = decoded
  } catch {}
  next()
}

router.post('/session',           optionalAuth, chatCtrl.startSession)
router.patch('/session/:session_id/close', optionalAuth, chatCtrl.closeSession)
router.post('/message',           optionalAuth, chatCtrl.sendMessage)
router.get('/providers',          optionalAuth, chatCtrl.searchProviders)

module.exports = router