import { z } from 'zod'
import { LANGUAGES } from '../config/languages.js'
import { THEMES } from '../config/themes.js'

// Messages are CODES (the frontend translates them, see errorHandler)

const email = z.string().trim().max(254, 'emailTooLong').pipe(z.email('emailInvalid').toLowerCase())

// bcrypt only uses the first 72 bytes and silently ignores the rest, so cap by bytes, not characters
// (emoji / non-Latin letters take 2-4 bytes each)
const password = z.string()
  .min(8, 'passwordTooShort')
  .refine(value => Buffer.byteLength(value, 'utf8') <= 72, 'passwordTooLong')

// Free-format display name: any characters, spaces, any case. Inner whitespace runs collapse to one space.
const nickname = z.string()
  .trim()
  .transform(value => value.replace(/\s+/g, ' '))
  .pipe(z.string().min(2, 'nicknameTooShort').max(30, 'nicknameTooLong'))

const theme = z.enum(THEMES, 'unknownTheme')
const language = z.enum(LANGUAGES, 'unknownLanguage')

export const registerSchema = z.object({
  email,
  nickname,
  password,
  // Picked on the sign-up form; older clients may leave them out (theme → null = never picked)
  theme: theme.nullable().optional(),
  language: language.optional(),
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'passwordRequired'),
})

// Each field is optional, but at least one must be sent
export const updateUserSchema = z.object({
  nickname: nickname.optional(),
  theme: theme.optional(),
  language: language.optional(),
}).refine(
  value => value.nickname !== undefined || value.theme !== undefined || value.language !== undefined,
  'nothingToUpdate',
)

export const deleteUserSchema = z.object({
  password: z.string().min(1, 'passwordRequired'),
})

export const forgotPasswordSchema = z.object({
  email,
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1).max(200),
  password,
})

export const notificationsSchema = z.object({
  enabled: z.boolean(),
})

export const verifyEmailSchema = z.object({
  token: z.string().min(1).max(200),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type NotificationsInput = z.infer<typeof notificationsSchema>
