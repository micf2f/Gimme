// Private mode and blocked storage throw: settings then simply aren't kept
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // not kept
  }
}

/** A stored value that must be one of `allowed` */
export function readChoice<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const value = readStored(key)
  return allowed.includes(value as T) ? value as T : fallback
}
