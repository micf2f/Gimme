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

// Filled in step 4 (guest reservations). Never sent to the owner: they only get `isReserved`.
const reservationSchema = new mongoose.Schema({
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
}, { timestamps: true })

// The list is shown newest first
itemSchema.index({ wishlistId: 1, createdAt: -1 })

export type ItemDoc = InferSchemaType<typeof itemSchema> & { _id: mongoose.Types.ObjectId }

export const Item = mongoose.model('Item', itemSchema)
