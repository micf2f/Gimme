declare global {
  namespace Express {
    interface Request {
      /** Set by `requireUser` from the access token. */
      user?: { id: string }
    }
  }
}

export {}
