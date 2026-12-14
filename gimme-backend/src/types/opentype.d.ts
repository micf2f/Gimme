// The font parser satori itself uses (no published types): only what og/shareCard.ts needs
declare module '@shuding/opentype.js' {
  export type Font = {
    unitsPerEm: number
    charToGlyphIndex: (char: string) => number
    charToGlyph: (char: string) => { advanceWidth?: number }
  }
  const opentype: { parse: (buffer: ArrayBuffer) => Font }
  export default opentype
}
