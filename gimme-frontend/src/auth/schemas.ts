import { z } from 'zod'

/**
 * Form schemas mirroring the backend rules (gimme-backend/src/validation/userSchemas.ts),
 * so users see problems before submitting. The backend stays the source of truth.
 * Messages are translation keys (src/lang), translated when shown (see i18n/messages.ts).
 */

// `.pipe` runs the format check only when the email isn't empty, so an empty field shows one clear message
const email = z.string()
  .trim()
  .min(1, 'errors.emailRequired')
  .max(254, 'errors.emailTooLong')
  .pipe(z.email('errors.emailInvalid'))

const newPassword = z.string()
  .min(8, 'errors.passwordTooShort')
  // bcrypt on the backend only uses the first 72 bytes
  .refine(value => new TextEncoder().encode(value).length <= 72, 'errors.passwordTooLong')

const nickname = z.string()
  .trim()
  .transform(value => value.replace(/\s+/g, ' '))
  .pipe(z.string()
    .min(2, 'errors.nicknameTooShort')
    .max(30, 'errors.nicknameTooLong'))

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'errors.passwordRequired'),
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
  confirm: z.string().min(1, 'errors.repeatPassword'),
}).refine(data => data.password === data.confirm, {
  message: 'errors.passwordsDiffer',
  path: ['confirm'],
  // Run even when other fields have errors, so every problem shows at once
  when: () => true,
})

export const editNicknameSchema = z.object({
  nickname,
})

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'errors.deletePassword'),
})

export type LoginValues = z.input<typeof loginSchema>
export type EditNicknameValues = z.input<typeof editNicknameSchema>
export type DeleteAccountValues = z.input<typeof deleteAccountSchema>
export type RegisterValues = z.input<typeof registerSchema>
export type ForgotPasswordValues = z.input<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.input<typeof resetPasswordSchema>
export type ReserveValues = z.input<typeof reserveSchema>
