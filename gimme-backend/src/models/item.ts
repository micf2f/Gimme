import mongoose, { type InferSchemaType } from 'mongoose'
import { ITEM_NOTE_MAX, ITEM_TITLE_MAX, PRICE_AMOUNT_MAX, URL_MAX } from '../config/limits.js'

export const ARCHIVE_REASONS = ['gifted'] as const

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

// A confirmed guest reservation (see reservationService). Never sent to anyone: the DTO only has `isReserved`.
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
  // "Alternative link": once a reserved wish has a link it can't change (the guest may already be buying it
  // there), so the owner adds another one here. Kept (and both editable) after the reservation ends.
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
  // Copied from the image (height / width) so listing items needs no image lookup.
  // Photo/card views keep each photo's own proportions and reserve this space before it loads.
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
  // Set when the owner removes a reserved wish because it was gifted: it leaves the lists (owner + guests)
  // and the 30-item count, keeps its photo and reservation (so the guest's cancel link can say "already
  // gifted"). An archive screen comes later.
  archivedAt: {
    type: Date,
    default: null,
  },
  archivedReason: {
    type: String,
    enum: ARCHIVE_REASONS,
    default: null,
  },
  // The owner's order (drag-and-drop): lists are sorted by it, smallest first. A new wish gets -(creation time
  // in ms), always below everything else, so it lands first. Reordering sets 0, 1, 2... (see reorderItems).
  position: {
    type: Number,
    default: () => -Date.now(),
  },
}, { timestamps: true })

// Lists are shown in the owner's order
itemSchema.index({ wishlistId: 1, position: 1 })
// Cancel links find the reservation by this hash; items without a reservation are left out of the index
itemSchema.index({ 'reservation.cancelTokenHash': 1 }, { unique: true, sparse: true })

/** How every list is sorted: the owner's order (ties, which shouldn't happen: newest first) */
export const LIST_ORDER = { position: 1, createdAt: -1, _id: -1 } as const

export type ItemDoc = InferSchemaType<typeof itemSchema> & { _id: mongoose.Types.ObjectId }

export const Item = mongoose.model('Item', itemSchema)
