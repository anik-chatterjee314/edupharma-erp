import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🧹 Cleaning database completely...');
  
  // Delete everything in order (respecting foreign keys)
  await prisma.mark.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.reminder.deleteMany();
  await prisma.feeSchedule.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.document.deleteMany();
  await prisma.studyMaterial.deleteMany();
  await prisma.test.deleteMany();
  await prisma.income.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.student.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.batch.deleteMany();
  await prisma.course.deleteMany();
  await prisma.user.deleteMany();
  await prisma.academySettings.deleteMany();
  
  console.log('✅ All data purged.');

  // Create clean Academy Settings
  await prisma.academySettings.create({
    data: {
      name: 'EduPharma Group Pharmacy Academy',
      address: 'Nagpur, Maharashtra, India',
      email: 'admin@edupharmaacademy.in',
      phone: '9876543210',
      penaltyType: 'daily',
      penaltyAmount: 50,
      gracePeriod: 7,
      maxPenalty: 2000
    }
  });
  console.log('✅ Academy settings created');

  // Create Admin User (NO password — admin sets their own password on first visit)
  await prisma.user.create({
    data: {
      email: 'admin@edupharmaacademy.in',
      password: null,
      passwordSet: false,
      role: 'ADMIN',
      isActive: true,
    }
  });
  console.log('✅ Admin user created (admin@edupharmaacademy.in — needs first-time password setup)');

  // Standard pharmacy course degrees (can also be edited/deleted by Admin in Settings)
  await prisma.course.createMany({
    data: [
      { name: 'D.Pharm', fullName: 'Diploma in Pharmacy', duration: '2 Years' },
      { name: 'B.Pharm', fullName: 'Bachelor of Pharmacy', duration: '4 Years' },
      { name: 'M.Pharm', fullName: 'Master of Pharmacy', duration: '2 Years' },
    ]
  });
  console.log('✅ Pharmacy courses initialized (D.Pharm, B.Pharm, M.Pharm)');

  // Standard academic batches (can be managed by Admin in Settings)
  await prisma.batch.createMany({
    data: [
      { name: 'Batch 2024-2026', year: '2024-2026', section: 'A' },
      { name: 'Batch 2025-2027', year: '2025-2027', section: 'A' },
    ]
  });
  console.log('✅ Batches initialized (Batch 2024-2026, Batch 2025-2027)');

  console.log('\n🎉 Fresh, Clean Production Database Ready!');
  console.log('   Admin Email: admin@edupharmaacademy.in');
  console.log('   👉 First-time setup: Visit http://localhost:5000/setup-password');
  console.log('   👉 All mock test subjects, marks, payments, students & fake fees have been removed.\n');
}

main()
  .catch(e => { console.error('❌ Seed failed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
