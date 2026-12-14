import { z } from 'zod'
import { email } from './userSchemas.js'

// Lowercased, so the 3-per-list limit can't be dodged with "Anna@Mail.com" vs "anna@mail.com"
export const reserveSchema = z.object({ email })
