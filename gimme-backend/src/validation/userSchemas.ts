import { z } from 'zod'
import { THEMES } from '../config/themes.js'

const email = z.string().trim().max(254, 'Email must be at most 254 characters').pipe(z.email().toLowerCase())

// bcrypt only uses the first 72 bytes and silently ignores the rest, so cap by bytes, not characters
// (emoji / non-Latin letters take 2-4 bytes each)
const password = z.string()
  .min(8, 'Password must be at least 8 characters')
  .refine(value => Buffer.byteLength(value, 'utf8') <= 72, 'Password is too long (max 72 bytes)')

// Free-format display name: any characters, spaces, any case. Inner whitespace runs collapse to one space.
const nickname = z.string()
  .trim()
  .transform(value => value.replace(/\s+/g, ' '))
  .pipe(z.string().min(2, 'Nickname must be at least 2 characters').max(30, 'Nickname must be at most 30 characters'))

export const registerSchema = z.object({
  email,
  nickname,
  password,
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1),
})

// Each field is optional, but at least one must be sent
export const updateUserSchema = z.object({
  nickname: nickname.optional(),
  theme: z.enum(THEMES, 'Unknown theme').optional(),
}).refine(value => value.nickname !== undefined || value.theme !== undefined, 'Nothing to update')

export const deleteUserSchema = z.object({
  password: z.string().min(1),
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
