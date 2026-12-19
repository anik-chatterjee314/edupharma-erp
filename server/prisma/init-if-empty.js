import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function initIfEmpty() {
  const userCount = await prisma.user.count();
  if (userCount > 0) {
    console.log(`✅ Database already initialized (${userCount} user(s)). Skipping initial seed.`);
    return;
  }

  console.log('🌱 Empty database detected — creating initial production setup...');

  const settingsCount = await prisma.academySettings.count();
  if (settingsCount === 0) {
    await prisma.academySettings.create({
      data: {
        name: 'EduPharma Group Pharmacy Academy',
        address: 'Nagpur, Maharashtra, India',
        email: 'admin@edupharmaacademy.in',
        phone: '9876543210',
        penaltyType: 'daily',
        penaltyAmount: 50,
        gracePeriod: 7,
        maxPenalty: 2000,
      },
    });
  }

  await prisma.user.create({
    data: {
      email: 'admin@edupharmaacademy.in',
      password: null,
      passwordSet: false,
      role: 'ADMIN',
      isActive: true,
    },
  });

  const courseCount = await prisma.course.count();
  if (courseCount === 0) {
    await prisma.course.createMany({
      data: [
        { name: 'D.Pharm', fullName: 'Diploma in Pharmacy', duration: '2 Years' },
        { name: 'B.Pharm', fullName: 'Bachelor of Pharmacy', duration: '4 Years' },
        { name: 'M.Pharm', fullName: 'Master of Pharmacy', duration: '2 Years' },
      ],
    });
  }

  const batchCount = await prisma.batch.count();
  if (batchCount === 0) {
    await prisma.batch.createMany({
      data: [
        { name: 'Batch 2024-2026', year: '2024-2026', section: 'A' },
        { name: 'Batch 2025-2027', year: '2025-2027', section: 'A' },
      ],
    });
  }

  console.log('🎉 Initial database ready! Admin email: admin@edupharmaacademy.in (set password at /setup-password)');
}

initIfEmpty()
  .catch((e) => {
    console.error('❌ Database initialization failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
