import express from 'express'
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
import { limiter } from '../middleware/rateLimit.js'
import { requireUser } from '../middleware/requireUser.js'
import { validateBody } from '../middleware/validate.js'
import {
  deleteUserSchema,
  forgotPasswordSchema,
  loginSchema,
  notificationsSchema,
  registerSchema,
  resetPasswordSchema,
  tokenSchema,
  updateUserSchema,
} from '../validation/userSchemas.js'

const router = express.Router()

// Login guessing: only FAILED logins count. Per IP stops one machine trying many emails, per email stops many
// machines guessing one password. Any typed email counts, account or not, so the limit never reveals accounts.
const LOGIN_MINUTES = 15
const tooManyLogins = { code: 'tooManyLogins', message: 'Too many login attempts, try again later', params: { minutes: LOGIN_MINUTES } }
const loginIpLimiter = limiter(LOGIN_MINUTES, 20, { skipSuccessfulRequests: true, message: tooManyLogins })
// After validateBody: the email is already trimmed and lowercased
const loginEmailLimiter = limiter(LOGIN_MINUTES, 5, {
  skipSuccessfulRequests: true,
  keyGenerator: req => `email:${(req.body as { email: string }).email}`,
  message: tooManyLogins,
})
// Only accounts actually created count
const registerLimiter = limiter(60, 3, {
  skipFailedRequests: true,
  message: { code: 'tooManySignups', message: 'Too many new accounts from this network, try again later' },
})

router.post('/', registerLimiter, validateBody(registerSchema), register)
router.post('/login', loginIpLimiter, validateBody(loginSchema), loginEmailLimiter, login)
router.post('/refresh', refresh)
router.post('/logout', logout)
// Each one sends an email
router.post('/password/forgot', limiter(15, 5), validateBody(forgotPasswordSchema), forgotPassword)
router.post('/password/reset', validateBody(resetPasswordSchema), resetPassword)
router.post('/email/verify', limiter(15, 30), validateBody(tokenSchema), verifyEmail)

router.get('/me', requireUser, getMe)
router.patch('/me', requireUser, validateBody(updateUserSchema), updateMe)
router.put('/me/notifications', requireUser, validateBody(notificationsSchema), setNotifications)
router.delete('/me', requireUser, validateBody(deleteUserSchema), deleteMe)

export default router
