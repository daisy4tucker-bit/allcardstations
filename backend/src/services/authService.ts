import { db } from '../database/store.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { generateToken } from '../utils/jwt.js';
import { BadRequestError, UnauthorizedError, ConflictError } from '../utils/errors.js';
import { Role, UserWithProfile } from '../models/types.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  const normalizedEmail = data.email.trim().toLowerCase();
  const existingUser = await db.findUserByEmail(normalizedEmail);
  if (existingUser) {
    throw new ConflictError('An account with this email address already exists. Please sign in.');
  }

  const passwordHash = await hashPassword(data.password);
  const newUser = await db.createUser({
    firstName: data.firstName.trim(),
    lastName: data.lastName.trim(),
    email: normalizedEmail,
    passwordHash,
    role: Role.CUSTOMER,
  });

  const profile = await db.findProfileByUserId(newUser.id);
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

  // Ensure Daisy Tucker or any Admin email gets full ADMIN role privileges
  const userEmail = user.email.toLowerCase();
  if (userEmail === 'daisy4tucker@gmail.com' || userEmail.startsWith('admin@')) {
    user.role = Role.ADMIN;
  }

  const profile = await db.findProfileByUserId(user.id);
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
  if (userEmail === 'daisy4tucker@gmail.com' || userEmail.startsWith('admin@')) {
    user.role = Role.ADMIN;
  }

  const profile = await db.findProfileByUserId(user.id);
  const { passwordHash: _, ...safeUser } = user;
  return {
    ...safeUser,
    profile,
  };
}
