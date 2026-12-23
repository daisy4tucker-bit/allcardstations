import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { JWTPayload } from '../models/types.js';

const COMPROMISED_DEV_SECRETS = new Set([
  'allcardstatus_super_secret_jwt_key_phase2_dev',
  'allcardvault_super_secret_jwt_key_phase2_dev',
  'allcardstation_super_secret_jwt_key_phase2_dev',
]);

const envJwtSecret = process.env.JWT_SECRET?.trim();
const JWT_SECRET =
  envJwtSecret && !COMPROMISED_DEV_SECRETS.has(envJwtSecret)
    ? envJwtSecret
    : crypto.randomBytes(32).toString('hex');

if (!envJwtSecret || COMPROMISED_DEV_SECRETS.has(envJwtSecret)) {
  console.warn(
    '[Security] JWT_SECRET is missing or matches a deprecated default; using ephemeral random signing secret for this runtime.'
  );
}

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

  return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as JWTPayload;
}
