import mongoose from 'mongoose'

const AUTH_TOKEN_TYPES = ['refresh', 'password_reset', 'email_verify'] as const
export type AuthTokenType = typeof AUTH_TOKEN_TYPES[number]

// Session and link tokens, stored only as sha256 hashes; Mongo drops expired ones (TTL index on expiresAt)
const authTokenSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: AUTH_TOKEN_TYPES,
    required: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  tokenHash: {
    type: String,
    required: true,
    unique: true,
  },
  expiresAt: {
    type: Date,
    required: true,
    expires: 0,
  },
}, { timestamps: true })

export const AuthToken = mongoose.model('AuthToken', authTokenSchema)
