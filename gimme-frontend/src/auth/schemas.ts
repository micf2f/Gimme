import { z } from 'zod'

/**
 * Form schemas mirroring the backend rules (gimme-backend/src/validation/userSchemas.ts),
 * so users see problems before submitting. The backend stays the source of truth.
 */

// `.pipe` runs the format check only when the email isn't empty, so an empty field shows one clear message
const email = z.string()
  .trim()
  .min(1, 'Enter your email')
  .max(254, 'Email must be at most 254 characters')
  .pipe(z.email('Enter a valid email'))

const newPassword = z.string()
  .min(8, 'Password must be at least 8 characters')
  // bcrypt on the backend only uses the first 72 bytes
  .refine(value => new TextEncoder().encode(value).length <= 72, 'Password is too long')

const nickname = z.string()
  .trim()
  .transform(value => value.replace(/\s+/g, ' '))
  .pipe(z.string()
    .min(2, 'Nickname must be at least 2 characters')
    .max(30, 'Nickname must be at most 30 characters'))

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
})

export const registerSchema = z.object({
  nickname,
  email,
  password: newPassword,
})

export const forgotPasswordSchema = z.object({
  email,
})

/** Guest reserving a wish on a shared list (mirrors gimme-backend/src/validation/reservationSchemas.ts) */
export const reserveSchema = z.object({
  email,
})

export const resetPasswordSchema = z.object({
  password: newPassword,
  confirm: z.string().min(1, 'Repeat the password'),
}).refine(data => data.password === data.confirm, {
  message: 'Passwords don’t match',
  path: ['confirm'],
  // Run even when other fields have errors, so every problem shows at once
  when: () => true,
})

export const editNicknameSchema = z.object({
  nickname,
})

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Enter your password to confirm'),
})

export type LoginValues = z.input<typeof loginSchema>
export type EditNicknameValues = z.input<typeof editNicknameSchema>
export type DeleteAccountValues = z.input<typeof deleteAccountSchema>
export type RegisterValues = z.input<typeof registerSchema>
export type ForgotPasswordValues = z.input<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.input<typeof resetPasswordSchema>
export type ReserveValues = z.input<typeof reserveSchema>
