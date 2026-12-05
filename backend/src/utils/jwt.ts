import jwt from 'jsonwebtoken';
import { JWTPayload } from '../models/types.js';

const JWT_SECRET = process.env.JWT_SECRET || 'allcardstatus_super_secret_jwt_key_phase2_dev';
const LEGACY_SECRETS = ['allcardvault_super_secret_jwt_key_phase2_dev', 'allcardstation_super_secret_jwt_key_phase2_dev'];
const JWT_EXPIRES_IN = '7d';

export function generateToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: JWT_EXPIRES_IN,
  });
}

export function verifyToken(token: string): JWTPayload {
  if (typeof token !== 'string' || !token.trim() || token.length > 4096) {
    throw new Error('Invalid token.');
  }

  try {
    return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as JWTPayload;
  } catch (err) {
    for (const legacy of LEGACY_SECRETS) {
      if (JWT_SECRET !== legacy) {
        try {
          return jwt.verify(token, legacy, { algorithms: ['HS256'] }) as JWTPayload;
        } catch {
          // continue
        }
      }
    }
    throw err;
  }
}
