import mongoose from 'mongoose'

/**
 * Item photos, already shrunk and converted to WebP (see imageService).
 * Kept out of `items` so listing items never loads image bytes; served by `GET /images/:id`.
 * An image is never changed: a new photo gets a new id, so browsers may cache it forever.
 */
const imageSchema = new mongoose.Schema({
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  contentType: {
    type: String,
    required: true,
  },
  data: {
    type: Buffer,
    required: true,
  },
  size: {
    type: Number,
    required: true,
  },
  width: {
    type: Number,
    required: true,
  },
  height: {
    type: Number,
    required: true,
  },
}, { timestamps: true })

export const Image = mongoose.model('Image', imageSchema)
