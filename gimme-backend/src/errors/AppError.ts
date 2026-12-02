/**
 * Expected failure with an HTTP status. Throw it from services;
 * `errorHandler` turns it into `{ message }` with that status.
 */
export class AppError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
    this.name = 'AppError'
  }
}
