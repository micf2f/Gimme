import mongoose, { type InferSchemaType } from 'mongoose'
import { ITEM_NOTE_MAX, ITEM_TITLE_MAX, PRICE_AMOUNT_MAX, URL_MAX } from '../config/limits.js'

const priceSchema = new mongoose.Schema({
  // Minor units (cents) so money math never hits float rounding
  amount: {
    type: Number,
    required: true,
    min: 0,
    max: PRICE_AMOUNT_MAX,
  },
  // ISO 4217, e.g. 'USD'
  currency: {
    type: String,
    required: true,
  },
}, { _id: false })

// A confirmed guest reservation. Never sent to anyone: the DTO only has `isReserved`.
const reservationSchema = new mongoose.Schema({
  // Normalized: trimmed, lowercase
  email: {
    type: String,
    required: true,
  },
  reservedAt: {
    type: Date,
    required: true,
  },
  // sha256 of the token in the guest's "cancel reservation" link
  cancelTokenHash: {
    type: String,
    required: true,
  },
}, { _id: false })

const itemSchema = new mongoose.Schema({
  wishlistId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Wishlist',
    required: true,
  },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: ITEM_TITLE_MAX,
  },
  url: {
    type: String,
    default: null,
    maxlength: URL_MAX,
  },
  // Once a reserved wish has a link it can't change (the guest may be buying it there): the owner adds this one
  altUrl: {
    type: String,
    default: null,
    maxlength: URL_MAX,
  },
  imageId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Image',
    default: null,
  },
  // Photo height / width, copied here so listing items needs no image lookup
  imageAspect: {
    type: Number,
    default: null,
  },
  price: {
    type: priceSchema,
    default: null,
  },
  note: {
    type: String,
    default: null,
    maxlength: ITEM_NOTE_MAX,
  },
  reservation: {
    type: reservationSchema,
    default: null,
  },
  // Set when the owner removes a wish because it was gifted: it leaves the lists and the 30-item count, keeps its
  // photo and reservation (so the guest's cancel link can say "already gifted"). An archive screen comes later.
  archivedAt: {
    type: Date,
    default: null,
  },
  archivedReason: {
    type: String,
    enum: ['gifted'],
    default: null,
  },
  // The owner's order, smallest first. A new wish gets -(creation time in ms), so it lands first; reordering
  // sets 0, 1, 2…
  position: {
    type: Number,
    default: () => -Date.now(),
  },
}, { timestamps: true })

itemSchema.index({ wishlistId: 1, position: 1 })
// Cancel links find the reservation by this hash
itemSchema.index({ 'reservation.cancelTokenHash': 1 }, { unique: true, sparse: true })

/** Every list: the owner's order (ties, which shouldn't happen: newest first) */
export const LIST_ORDER = { position: 1, createdAt: -1, _id: -1 } as const

export type ItemDoc = InferSchemaType<typeof itemSchema> & { _id: mongoose.Types.ObjectId }

export const Item = mongoose.model('Item', itemSchema)
