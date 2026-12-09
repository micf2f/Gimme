/**
 * Expected failure with an HTTP status. Throw it from services;
 * `errorHandler` turns it into `{ code, message, params? }` with that status.
 * `code` is what the frontend translates (its `errors.<code>` texts); `message` is the English text for logs,
 * API users and as a fallback. `params` fill placeholders in the translation, e.g. `{ max: 30 }`.
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly params?: Record<string, string | number>,
  ) {
    super(message)
    this.name = 'AppError'
  }
}
