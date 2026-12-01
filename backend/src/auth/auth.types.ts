import { Request } from 'express'

export interface SafeUser {
  id: string
  email: string
  displayName: string
  createdAt: Date
}

export interface JwtPayload {
  sub: string
  email: string
  tokenUse: 'access' | 'refresh'
}

export interface AuthenticatedRequest extends Request {
  user: JwtPayload
}
