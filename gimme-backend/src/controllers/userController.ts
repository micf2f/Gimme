import type { Request, Response } from 'express'
import { currentUserId } from '../middleware/requireUser.js'
import * as userService from '../services/userService.js'
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from '../utils/tokens.js'

const readRefreshCookie = (req: Request): string | undefined => {
  const token: unknown = req.cookies?.[REFRESH_COOKIE]
  return typeof token === 'string' ? token : undefined
}

const sendAuth = (res: Response, { user, accessToken, refreshToken }: Awaited<ReturnType<typeof userService.login>>, status = 200) => {
  setAuthCookies(res, accessToken, refreshToken)
  res.status(status).json({ data: user })
}

export const register = async (req: Request, res: Response) => {
  sendAuth(res, await userService.register(req.body), 201)
}

export const login = async (req: Request, res: Response) => {
  sendAuth(res, await userService.login(req.body))
}

export const refresh = async (req: Request, res: Response) => {
  try {
    sendAuth(res, await userService.refresh(readRefreshCookie(req)))
  } catch (error) {
    clearAuthCookies(res)
    throw error
  }
}

export const logout = async (req: Request, res: Response) => {
  await userService.logout(readRefreshCookie(req))
  clearAuthCookies(res)
  res.json({ message: 'Logged out' })
}

export const forgotPassword = async (req: Request, res: Response) => {
  await userService.requestPasswordReset(req.body.email)
  res.json({ message: 'If this email is registered, a reset link has been sent' })
}

export const resetPassword = async (req: Request, res: Response) => {
  await userService.resetPassword(req.body)
  clearAuthCookies(res)
  res.json({ message: 'Password updated. Please log in again' })
}

export const getMe = async (req: Request, res: Response) => {
  res.json({ data: await userService.getUserById(currentUserId(req)) })
}

export const updateMe = async (req: Request, res: Response) => {
  res.json({ data: await userService.updateUser(currentUserId(req), req.body) })
}

export const deleteMe = async (req: Request, res: Response) => {
  await userService.deleteAccount(currentUserId(req), req.body.password)
  clearAuthCookies(res)
  res.json({ message: 'Account deleted' })
}

export const setNotifications = async (req: Request, res: Response) => {
  res.json({ data: await userService.setNotifications(currentUserId(req), req.body.enabled) })
}

export const verifyEmail = async (req: Request, res: Response) => {
  res.json({ data: await userService.verifyEmail(req.body.token) })
}
