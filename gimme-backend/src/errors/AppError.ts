/**
 * Expected failure with an HTTP status, turned into `{ code, message, params? }` by errorHandler.
 * `code` is what the frontend translates (`errors.<code>`), `message` is English for logs and API users,
 * `params` fill placeholders in the translation, e.g. `{ max: 30 }`.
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

export const linkExpiredError = () => new AppError(400, 'linkExpired', 'This link has expired or was already used')
