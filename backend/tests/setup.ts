import fs from 'fs';
import path from 'path';

const testDbPath = path.resolve(__dirname, '../prisma/test.db');
if (fs.existsSync(testDbPath)) {
  fs.unlinkSync(testDbPath);
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = `file:${testDbPath}`;
