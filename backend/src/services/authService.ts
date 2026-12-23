import { db } from '../database/store.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { generateToken } from '../utils/jwt.js';
import { BadRequestError, UnauthorizedError, ConflictError } from '../utils/errors.js';
import { Role, UserWithProfile } from '../models/types.js';
import {
  containsInjectionOrProbePayload,
  isDisposableOrProbeEmail,
  isReservedAdminOrOwnerEmail,
  sanitizePlainText,
} from '../utils/securityGuard.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sanitizeProfilePreferences(raw: string | null | undefined): string | null {
  if (!raw) return raw ?? null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'telegramConfig' in parsed) {
      const { telegramConfig: _omitted, ...safeRest } = parsed;
      return JSON.stringify(safeRest);
    }
    return raw;
  } catch {
    return raw;
  }
}

function sanitizeProfile<T extends { preferences?: string | null }>(profile: T | null): T | null {
  if (!profile) return profile;
  return {
    ...profile,
    preferences: sanitizeProfilePreferences(profile.preferences),
  };
}

export async function registerUser(data: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}): Promise<{ user: UserWithProfile; token: string }> {
  if (typeof data.firstName !== 'string' || !data.firstName.trim() || data.firstName.trim().length > 60) {
    throw new BadRequestError('Please enter a valid first name.');
  }
  if (typeof data.lastName !== 'string' || !data.lastName.trim() || data.lastName.trim().length > 60) {
    throw new BadRequestError('Please enter a valid last name.');
  }
  if (typeof data.email !== 'string' || !EMAIL_PATTERN.test(data.email.trim()) || data.email.trim().length > 180) {
    throw new BadRequestError('Please enter a valid email address.');
  }
  if (typeof data.password !== 'string' || data.password.length < 6 || data.password.length > 128) {
    throw new BadRequestError('Password must be between 6 and 128 characters.');
  }

  if (
    containsInjectionOrProbePayload(data.firstName) ||
    containsInjectionOrProbePayload(data.lastName) ||
    containsInjectionOrProbePayload(data.email)
  ) {
    throw new BadRequestError('Submitted registration fields contain unsafe characters.');
  }

  const normalizedEmail = data.email.trim().toLowerCase();
  if (isReservedAdminOrOwnerEmail(normalizedEmail)) {
    throw new ConflictError('This email address is reserved and cannot be registered publicly.');
  }
  if (isDisposableOrProbeEmail(normalizedEmail)) {
    throw new BadRequestError('Please use a valid permanent email address.');
  }

  const cleanFirstName = sanitizePlainText(data.firstName, 60);
  const cleanLastName = sanitizePlainText(data.lastName, 60);
  if (!cleanFirstName || !cleanLastName) {
    throw new BadRequestError('Please enter a valid first and last name.');
  }

  const existingUser = await db.findUserByEmail(normalizedEmail);
  if (existingUser) {
    throw new ConflictError('An account with this email address already exists. Please sign in.');
  }

  const passwordHash = await hashPassword(data.password);
  const newUser = await db.createUser({
    firstName: cleanFirstName,
    lastName: cleanLastName,
    email: normalizedEmail,
    passwordHash,
    role: Role.CUSTOMER,
  });

  const profile = sanitizeProfile(await db.findProfileByUserId(newUser.id));
  const token = generateToken({
    userId: newUser.id,
    email: newUser.email,
    role: newUser.role,
  });

  const { passwordHash: _, ...safeUser } = newUser;

  return {
    user: {
      ...safeUser,
      profile,
    },
    token,
  };
}

export async function loginUser(data: {
  email: string;
  password: string;
}): Promise<{ user: UserWithProfile; token: string }> {
  if (typeof data.email !== 'string' || !data.email.trim() || typeof data.password !== 'string' || !data.password) {
    throw new UnauthorizedError('Invalid email or password.');
  }

  const user = await db.findUserByEmail(data.email.trim().toLowerCase());
  if (!user) {
    throw new UnauthorizedError('Invalid email or password.');
  }

  const isPasswordValid = await comparePassword(data.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new UnauthorizedError('Invalid email or password.');
  }

  // Ensure Daisy Tucker gets full ADMIN role privileges (without trusting arbitrary admin@ registrations)
  const userEmail = user.email.toLowerCase();
  if (userEmail === 'daisy4tucker@gmail.com') {
    user.role = Role.ADMIN;
  }

  const profile = sanitizeProfile(await db.findProfileByUserId(user.id));
  const token = generateToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  const { passwordHash: _, ...safeUser } = user;

  return {
    user: {
      ...safeUser,
      profile,
    },
    token,
  };
}

export async function getMe(userId: string): Promise<UserWithProfile> {
  const user = await db.findUserById(userId);
  if (!user) {
    throw new UnauthorizedError('User session not found.');
  }

  const userEmail = user.email.toLowerCase();
  if (userEmail === 'daisy4tucker@gmail.com') {
    user.role = Role.ADMIN;
  }

  const profile = sanitizeProfile(await db.findProfileByUserId(user.id));
  const { passwordHash: _, ...safeUser } = user;
  return {
    ...safeUser,
    profile,
  };
}
