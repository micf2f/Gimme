import mongoose, { type InferSchemaType } from 'mongoose'
import { THEMES } from '../config/themes.js'

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  // Display name only ("Anna Meow's wishlist"): free format, not unique, not used for login
  nickname: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 30,
  },
  passwordHash: {
    type: String,
    required: true,
    select: false,
  },
  // The wishlist's look, also shown to guests. null = never picked: the frontend keeps its local
  // theme and saves it here, guests get DEFAULT_THEME.
  theme: {
    type: String,
    enum: THEMES,
    default: null,
  },
  // Set when the owner clicks the link from the "confirm your email" email. Sign-up doesn't need it;
  // only email notifications do.
  emailVerifiedAt: {
    type: Date,
    default: null,
  },
  // "Email me when a wish is reserved / a reservation is cancelled". Emails go out only when the email
  // is verified too; on + not verified = waiting for the confirm link.
  notifyReservations: {
    type: Boolean,
    default: false,
  },
  // When "confirm your email" / password reset emails went out (LINK_EMAILS_PER_DAY per 24 h each)
  emailVerifySends: [{ type: Date }],
  passwordResetSends: [{ type: Date }],
}, { timestamps: true })

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: mongoose.Types.ObjectId }

export const User = mongoose.model('User', userSchema)
