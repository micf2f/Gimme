import type { Request, Response } from 'express'
import * as userService from '../services/userService.js'
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from '../utils/tokens.js'

// Errors thrown here (AppError, ZodError, ...) go to errorHandler; Express 5 forwards async rejections.

const readRefreshCookie = (req: Request): string | undefined => {
  const token: unknown = req.cookies?.[REFRESH_COOKIE]
  return typeof token === 'string' ? token : undefined
}

// requireUser runs before every handler that uses this
const currentUserId = (req: Request) => req.user!.id

export const register = async (req: Request, res: Response) => {
  const { user, accessToken, refreshToken } = await userService.register(req.body)
  setAuthCookies(res, accessToken, refreshToken)
  res.status(201).json({ data: user })
}

export const login = async (req: Request, res: Response) => {
  const { user, accessToken, refreshToken } = await userService.login(req.body)
  setAuthCookies(res, accessToken, refreshToken)
  res.status(200).json({ data: user })
}

export const refresh = async (req: Request, res: Response) => {
  try {
    const { user, accessToken, refreshToken } = await userService.refresh(readRefreshCookie(req))
    setAuthCookies(res, accessToken, refreshToken)
    res.status(200).json({ data: user })
  } catch (error) {
    clearAuthCookies(res)
    throw error
  }
}

export const logout = async (req: Request, res: Response) => {
  await userService.logout(readRefreshCookie(req))
  clearAuthCookies(res)
  res.status(200).json({ message: 'Logged out' })
}

export const forgotPassword = async (req: Request, res: Response) => {
  await userService.requestPasswordReset(req.body.email)
  res.status(200).json({ message: 'If this email is registered, a reset link has been sent' })
}

export const resetPassword = async (req: Request, res: Response) => {
  await userService.resetPassword(req.body)
  clearAuthCookies(res)
  res.status(200).json({ message: 'Password updated. Please log in again' })
}

export const getMe = async (req: Request, res: Response) => {
  const user = await userService.getUserById(currentUserId(req))
  res.status(200).json({ data: user })
}

export const updateMe = async (req: Request, res: Response) => {
  const user = await userService.updateUser(currentUserId(req), req.body)
  res.status(200).json({ data: user })
}

export const deleteMe = async (req: Request, res: Response) => {
  await userService.deleteAccount(currentUserId(req), req.body.password)
  clearAuthCookies(res)
  res.status(200).json({ message: 'Account deleted' })
}

export const setNotifications = async (req: Request, res: Response) => {
  const user = await userService.setNotifications(currentUserId(req), req.body.enabled)
  res.status(200).json({ data: user })
}

export const verifyEmail = async (req: Request, res: Response) => {
  const result = await userService.verifyEmail(req.body.token)
  res.status(200).json({ data: result })
}
