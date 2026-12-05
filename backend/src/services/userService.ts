import { db } from '../database/store.js';
import { prisma } from '../database/prisma.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { Profile, UserWithProfile } from '../models/types.js';

export async function getUserProfile(userId: string): Promise<{ user: UserWithProfile; profile: Profile }> {
  const user = await db.findUserById(userId);
  if (!user) {
    throw new NotFoundError('User not found.');
  }

  let profile = await db.findProfileByUserId(userId);
  if (!profile) {
    profile = await db.updateProfile(userId, {});
  }

  const { passwordHash: _, ...safeUser } = user;

  return {
    user: {
      ...safeUser,
      profile,
    },
    profile,
  };
}

export async function updateUserProfile(
  userId: string,
  data: {
    firstName?: string;
    lastName?: string;
    phone?: string | null;
    country?: string | null;
    avatar?: string | null;
    preferences?: string | null;
  }
): Promise<{ user: UserWithProfile; profile: Profile }> {
  const user = await db.findUserById(userId);
  if (!user) {
    throw new NotFoundError('User not found.');
  }

  const nextFirstName =
    typeof data.firstName === 'string' && data.firstName.trim()
      ? data.firstName.trim().slice(0, 60)
      : undefined;
  const nextLastName =
    typeof data.lastName === 'string' && data.lastName.trim()
      ? data.lastName.trim().slice(0, 60)
      : undefined;

  if (data.preferences !== undefined && data.preferences !== null) {
    if (typeof data.preferences !== 'string' || data.preferences.length > 25000) {
      throw new BadRequestError('Preferences payload is invalid.');
    }
  }

  if (nextFirstName || nextLastName) {
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(nextFirstName ? { firstName: nextFirstName } : {}),
        ...(nextLastName ? { lastName: nextLastName } : {}),
        updatedAt: new Date(),
      },
    });
    user.firstName = updatedUser.firstName;
    user.lastName = updatedUser.lastName;
    user.updatedAt = updatedUser.updatedAt.toISOString();
  }

  const profile = await db.updateProfile(userId, {
    phone: typeof data.phone === 'string' ? data.phone.trim().slice(0, 40) : data.phone === null ? null : undefined,
    country: typeof data.country === 'string' ? data.country.trim().slice(0, 80) : data.country === null ? null : undefined,
    avatar: typeof data.avatar === 'string' ? data.avatar.trim().slice(0, 500000) : data.avatar === null ? null : undefined,
    preferences: data.preferences,
  });

  const { passwordHash: _, ...safeUser } = user;

  return {
    user: {
      ...safeUser,
      profile,
    },
    profile,
  };
}
