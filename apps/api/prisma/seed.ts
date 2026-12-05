import 'dotenv/config';
import * as argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const directorName = process.env.DIRECTOR_NAME;
  const directorEmail = process.env.DIRECTOR_EMAIL;
  const directorPassword = process.env.DIRECTOR_PASSWORD;

  if (!databaseUrl || !directorName || !directorEmail || !directorPassword) {
    throw new Error(
      'DATABASE_URL atau konfigurasi Director belum lengkap di .env',
    );
  }

  const adapter = new PrismaPg({
    connectionString: databaseUrl,
  });

  const prisma = new PrismaClient({ adapter });

  try {
    const hashedPassword = await argon2.hash(directorPassword);

    const director = await prisma.user.upsert({
      where: {
        email: directorEmail,
      },
      update: {},
      create: {
        name: directorName,
        email: directorEmail,
        password: hashedPassword,
        role: 'DIRECTOR',
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    console.log('Director account ready:', director);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exitCode = 1;
});
