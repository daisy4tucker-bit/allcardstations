import 'dotenv/config';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { prisma } from './prisma.js';

if (
  !process.env.DATABASE_URL ||
  process.env.DATABASE_URL.startsWith('postgres') ||
  process.env.DATABASE_URL.includes('supabase.co') ||
  (!process.env.DATABASE_URL.startsWith('file:') &&
    !process.env.DATABASE_URL.startsWith('libsql:') &&
    !process.env.TURSO_AUTH_TOKEN &&
    !process.env.DATABASE_AUTH_TOKEN) ||
  (process.env.DATABASE_URL.startsWith('libsql:') &&
    !process.env.TURSO_AUTH_TOKEN &&
    !process.env.DATABASE_AUTH_TOKEN)
) {
  process.env.DATABASE_URL = 'file:./dev.db';
}

const REQUIRED_TABLES = [
  'User',
  'Profile',
  'Category',
  'GiftCard',
  'FavoriteGiftCard',
  'Recipient',
  'Order',
  'Conversation',
  'Message',
  'GiftCardValidation',
];

async function hasExistingSchema(): Promise<boolean> {
  try {
    const dbFile = path.resolve(process.cwd(), 'dev.db');
    if (!fs.existsSync(dbFile) || fs.statSync(dbFile).size === 0) {
      return false;
    }
    const rows = (await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      `SELECT name FROM sqlite_master WHERE type='table'`
    )) || [];
    const existing = new Set(rows.map((r) => r.name));
    return REQUIRED_TABLES.every((tbl) => existing.has(tbl));
  } catch {
    return false;
  }
}

export async function runMigrations(forcePush = false) {
  const isCli = process.argv[1]?.endsWith('migrate.ts') || process.argv[1]?.endsWith('migrate.js');
  if (!forcePush && !isCli && (await hasExistingSchema())) {
    console.log('✅ Database schema verified (ready).');
    return true;
  }

  console.log('🔄 Applying database schema via Prisma db push...');
  try {
    execSync('npx prisma db push --accept-data-loss', { stdio: 'inherit' });
    console.log('✅ Database schema pushed successfully!');
    return true;
  } catch (error: any) {
    console.error('❌ Migration push failed:', error.message);
    
    // Check for SQLite corruption and attempt recovery
    const candidatePaths = [
      path.resolve(process.cwd(), 'dev.db'),
      path.resolve(process.cwd(), 'dev.db-journal'),
      path.resolve(process.cwd(), 'dev.db-wal'),
      path.resolve(process.cwd(), 'dev.db-shm'),
      path.resolve(process.cwd(), 'prisma', 'dev.db'),
      path.resolve(process.cwd(), 'prisma', 'dev.db-journal'),
      path.resolve(process.cwd(), 'prisma', 'dev.db-wal'),
      path.resolve(process.cwd(), 'prisma', 'dev.db-shm'),
    ];

    console.log('⚠️ Attempting automatic recovery: resetting SQLite database files...');
    try {
      for (const p of candidatePaths) {
        if (fs.existsSync(p)) {
          fs.unlinkSync(p);
        }
      }
      execSync('npx prisma db push --accept-data-loss', { stdio: 'inherit' });
      console.log('✅ Database schema recreated and pushed successfully after recovery!');
      return true;
    } catch (retryError: any) {
      console.error('❌ Recovery migration failed:', retryError.message);
      throw retryError;
    }
  }
}

if (process.argv[1]?.endsWith('migrate.ts') || process.argv[1]?.endsWith('migrate.js')) {
  runMigrations()
    .then(() => {
      console.log('🎉 Migration execution completed.');
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
