import type { Request } from 'express'

type LocaleWithZones = Intl.Locale & { getTimeZones?: () => string[], timeZones?: string[] }

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** Time zone → country ("Europe/Kiev" → "UA"), from the Intl data Node already has; old codes (DD, SU…) skipped */
const ZONE_COUNTRY = new Map<string, string>()
for (const first of LETTERS) {
  for (const second of LETTERS) {
    const region = `${first}${second}`
    const locale = new Intl.Locale(`und-${region}`) as LocaleWithZones
    const zones = locale.getTimeZones?.() ?? locale.timeZones
    if (!zones || Intl.getCanonicalLocales(`und-${region}`)[0] !== `und-${region}`) continue
    for (const zone of zones) ZONE_COUNTRY.set(zone, region)
  }
}

const countryOfTimeZone = (timeZone: string) => {
  try {
    // "Europe/Kyiv" (newer browsers) → "Europe/Kiev" (Node's name)
    return ZONE_COUNTRY.get(new Intl.DateTimeFormat('en', { timeZone }).resolvedOptions().timeZone)
  } catch {
    return undefined
  }
}

/**
 * The person's country, two letters: where the request came from, as Cloudflare (in front of Render) tells, so it
 * matches what shops show their browser; else their device's time zone. Not known → undefined.
 */
export const personsCountry = (req: Request, timeZone?: string) => {
  const fromCloudflare = req.get('cf-ipcountry')?.toUpperCase()
  if (fromCloudflare && /^[A-Z]{2}$/.test(fromCloudflare) && fromCloudflare !== 'XX') return fromCloudflare
  return timeZone ? countryOfTimeZone(timeZone) : undefined
}
