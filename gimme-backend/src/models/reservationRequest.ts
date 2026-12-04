import mongoose from 'mongoose'

/**
 * A guest asked to reserve a wish and got a "confirm" email. Nothing is held until they confirm
 * (first confirm wins). Only the sha256 of the link's token is stored; Mongo drops expired ones (TTL).
 * Asking again for the same wish with the same email replaces the old request.
 */
const reservationRequestSchema = new mongoose.Schema({
  tokenHash: {
    type: String,
    required: true,
    unique: true,
  },
  itemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Item',
    required: true,
    index: true,
  },
  wishlistId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Wishlist',
    required: true,
    index: true,
  },
  /** Normalized: trimmed, lowercase */
  email: {
    type: String,
    required: true,
  },
  expiresAt: {
    type: Date,
    required: true,
    expires: 0,
  },
}, { timestamps: true })

export const ReservationRequest = mongoose.model('ReservationRequest', reservationRequestSchema)
