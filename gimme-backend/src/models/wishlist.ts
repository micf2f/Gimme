import mongoose from 'mongoose'
import { nanoid } from 'nanoid'

const wishlistSchema = new mongoose.Schema({
  // Not unique: one list per user for now, but several lists later only need new routes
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
    maxlength: 100,
    default: 'My wishlist',
  },
  // Public, unguessable id used in share links
  shareSlug: {
    type: String,
    required: true,
    unique: true,
    default: () => nanoid(12),
  },
  // Kept in sync by itemService. The 30-item limit is checked on this counter in one atomic update,
  // so two parallel "add item" requests can't both slip past it.
  itemCount: {
    type: Number,
    required: true,
    default: 0,
    min: 0,
  },
}, { timestamps: true })

export const Wishlist = mongoose.model('Wishlist', wishlistSchema)
