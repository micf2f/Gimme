import type { PhotoChange } from '../../api/items.ts'

/** What the photo picker currently shows */
export type PhotoState =
  | { kind: 'none' }
  | { kind: 'existing', src: string }
  | { kind: 'file', file: Blob, preview: string }
  /** `fromShop`: found on the shop page from the Link field, not typed into the photo picker */
  | { kind: 'url', url: string, fromShop?: boolean }

/** What to send to the API, given whether the item had a photo before */
export function toPhotoChange(state: PhotoState, hadPhoto: boolean): PhotoChange {
  switch (state.kind) {
    case 'file': return { kind: 'file', file: state.file }
    case 'url': return { kind: 'url', url: state.url }
    case 'none': return hadPhoto ? { kind: 'remove' } : { kind: 'keep' }
    case 'existing': return { kind: 'keep' }
  }
}
