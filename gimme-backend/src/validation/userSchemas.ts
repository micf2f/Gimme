import { z } from 'zod'
import { LANGUAGES } from '../config/languages.js'
import { THEMES } from '../config/themes.js'

// Messages are CODES: the frontend translates them

export const email = z.string().trim().max(254, 'emailTooLong').pipe(z.email('emailInvalid').toLowerCase())

export const token = z.string().min(1).max(200)

// bcrypt ignores everything past 72 bytes, so the cap is in bytes (emoji and Cyrillic take 2-4 each)
const password = z.string()
  .min(8, 'passwordTooShort')
  .refine(value => Buffer.byteLength(value, 'utf8') <= 72, 'passwordTooLong')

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
  theme: theme.nullable().optional(),
  language: language.optional(),
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'passwordRequired'),
})

export const updateUserSchema = z.object({
  nickname: nickname.optional(),
  theme: theme.optional(),
  language: language.optional(),
}).refine(value => Object.keys(value).length > 0, 'nothingToUpdate')

export const deleteUserSchema = z.object({
  password: z.string().min(1, 'passwordRequired'),
})

export const forgotPasswordSchema = z.object({ email })

export const resetPasswordSchema = z.object({ token, password })

export const notificationsSchema = z.object({ enabled: z.boolean() })

export const tokenSchema = z.object({ token })

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
