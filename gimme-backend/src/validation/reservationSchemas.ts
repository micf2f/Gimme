import { z } from 'zod'

export const reserveSchema = z.object({
  // Normalized so the 3-per-list limit can't be dodged with "Anna@Mail.com" vs "anna@mail.com"
  email: z.string().trim().max(254, 'emailTooLong').pipe(z.email('emailInvalid').toLowerCase()),
})

export const reservationTokenSchema = z.object({
  token: z.string().min(1).max(200),
})

export type ReserveInput = z.infer<typeof reserveSchema>
