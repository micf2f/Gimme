import mongoose from 'mongoose'

/**
 * How many confirmed reservations one guest email holds in one wishlist (max RESERVATIONS_PER_EMAIL).
 * The limit is checked and taken in one atomic upsert (see reservationService.takeQuota), so parallel
 * confirms can't slip past it. Kept in sync on confirm / cancel / account deletion.
 */
const reservationQuotaSchema = new mongoose.Schema({
  wishlistId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Wishlist',
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  count: {
    type: Number,
    required: true,
    default: 0,
    min: 0,
  },
})

reservationQuotaSchema.index({ wishlistId: 1, email: 1 }, { unique: true })

export const ReservationQuota = mongoose.model('ReservationQuota', reservationQuotaSchema)
