import express from 'express'
import { rateLimit } from 'express-rate-limit'
import {
  deleteMe,
  forgotPassword,
  getMe,
  login,
  logout,
  refresh,
  register,
  resetPassword,
  setNotifications,
  updateMe,
  verifyEmail,
} from '../controllers/userController.js'
import { requireUser } from '../middleware/requireUser.js'
import { validateBody } from '../middleware/validate.js'
import {
  deleteUserSchema,
  forgotPasswordSchema,
  notificationsSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateUserSchema,
  verifyEmailSchema,
} from '../validation/userSchemas.js'

const router = express.Router()

// Stops someone from flooding a mailbox with reset emails
const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many requests, try again later' },
})

// Guesses at email-confirm tokens
const verifyEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many requests, try again later' },
})

// Public
router.post('/', validateBody(registerSchema), register)
router.post('/login', validateBody(loginSchema), login)
router.post('/refresh', refresh)
router.post('/logout', logout)
router.post('/password/forgot', forgotPasswordLimiter, validateBody(forgotPasswordSchema), forgotPassword)
router.post('/password/reset', validateBody(resetPasswordSchema), resetPassword)
router.post('/email/verify', verifyEmailLimiter, validateBody(verifyEmailSchema), verifyEmail)

// Logged-in user
router.get('/me', requireUser, getMe)
router.patch('/me', requireUser, validateBody(updateUserSchema), updateMe)
router.put('/me/notifications', requireUser, validateBody(notificationsSchema), setNotifications)
router.delete('/me', requireUser, validateBody(deleteUserSchema), deleteMe)

export default router
