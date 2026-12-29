import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { UserRole, AgeGroup } from '@prisma/client';
import { env } from '../config/env';

const BCRYPT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface JwtPayload {
  userId: string;
  role: UserRole;
  email: string;
}

export function signAuthToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAuthToken(token: string): JwtPayload {
  return jwt.verify(token, env.jwtSecret) as JwtPayload;
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateInviteCode(prefix = 'SESA'): string {
  return `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function calculateAgeAndGroup(dob: Date): { ageYears: number; ageGroup: AgeGroup; isMinor: boolean } {
  const now = new Date();
  let ageYears = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
    ageYears--;
  }

  let ageGroup: AgeGroup = AgeGroup.EARLY_PRIMARY;
  if (ageYears >= 15) {
    ageGroup = AgeGroup.HIGH_SCHOOL;
  } else if (ageYears >= 12) {
    ageGroup = AgeGroup.MIDDLE_SCHOOL;
  } else if (ageYears >= 9) {
    ageGroup = AgeGroup.UPPER_PRIMARY;
  }

  return {
    ageYears,
    ageGroup,
    isMinor: ageYears < 18,
  };
}
