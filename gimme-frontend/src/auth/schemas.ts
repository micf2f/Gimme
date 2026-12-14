import { z } from 'zod'

// Mirror the backend's rules (validation/userSchemas.ts), which stay the source of truth. Messages are lang keys.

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

/** Forgot password, guest reserving a wish */
export const emailSchema = z.object({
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
export type EmailValues = z.input<typeof emailSchema>
export type ResetPasswordValues = z.input<typeof resetPasswordSchema>
