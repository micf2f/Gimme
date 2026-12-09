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
import { tooManyRequests } from '../middleware/errorHandler.js'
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
  message: tooManyRequests,
})

// Guesses at email-confirm tokens
const verifyEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooManyRequests,
})

// Login guessing: only FAILED logins count (a correct password never does). Per IP stops one machine trying many
// emails; per email stops guessing one account's password from many machines. The email key counts any typed email,
// account or not, so the limit never reveals which emails have accounts. Counters live in memory (reset on restart).
const LOGIN_WINDOW_MINUTES = 15
const tooManyLogins = {
  code: 'tooManyLogins',
  message: 'Too many login attempts, try again later',
  params: { minutes: LOGIN_WINDOW_MINUTES },
}
const loginIpLimiter = rateLimit({
  windowMs: LOGIN_WINDOW_MINUTES * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooManyLogins,
})
// Runs after validateBody, so the email is already trimmed + lowercased
const loginEmailLimiter = rateLimit({
  windowMs: LOGIN_WINDOW_MINUTES * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  keyGenerator: req => `email:${(req.body as { email: string }).email}`,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooManyLogins,
})

// Mass sign-ups from one IP: only accounts actually created count (a rejected form doesn't use a try)
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  skipFailedRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { code: 'tooManySignups', message: 'Too many new accounts from this network, try again later' },
})

// Public
router.post('/', registerLimiter, validateBody(registerSchema), register)
router.post('/login', loginIpLimiter, validateBody(loginSchema), loginEmailLimiter, login)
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
