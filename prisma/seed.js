/**
 * Gapuya Monie — Seed Script
 *
 * This seed:
 * 1. Bootstraps the fintech identity (or uses existing)
 * 2. Creates a test customer (not KYC verified — do that via API)
 *
 * Run: node prisma/seed.js
 */

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Gapuya Monie database...\n');

  // Check for an existing fintech placeholder
  const existingFintech = await prisma.fintech.findFirst();
  let fintech = existingFintech;

  if (!fintech) {
    fintech = await prisma.fintech.create({
      data: {
        name: 'Gapuya Monie',
        email: process.env.NIBSS_FINTECH_EMAIL || 'admin@gapuyamonie.com',
      },
    });
    console.log('✅ Fintech placeholder created (run /api/system/bootstrap to complete NIBSS onboarding)');
  } else {
    console.log(`ℹ️  Fintech already exists: ${fintech.email}`);
  }

  // Create a test customer
  const testEmail = 'testuser@gapuyamonie.com';
  const existingCustomer = await prisma.customer.findUnique({ where: { email: testEmail } });

  if (!existingCustomer) {
    const hashedPassword = await bcrypt.hash('TestPass1', 12);
    const customer = await prisma.customer.create({
      data: {
        firstName: 'Test',
        lastName: 'User',
        email: testEmail,
        phone: '08011111111',
        dob: '1995-06-15',
        password: hashedPassword,
        fintechId: fintech.id,
      },
    });
    console.log(`✅ Test customer created:`);
    console.log(`   Email: ${testEmail}`);
    console.log(`   Password: TestPass1`);
    console.log(`   Customer ID: ${customer.id}`);
  } else {
    console.log(`ℹ️  Test customer already exists: ${testEmail}`);
  }

  console.log('\n🎉 Seed complete!');
  console.log('\nNext steps:');
  console.log('  1. POST /api/system/bootstrap  — onboard with NIBSS');
  console.log('  2. POST /api/auth/login         — login with test user');
  console.log('  3. POST /api/customers/kyc      — submit BVN or NIN');
  console.log('  4. POST /api/customers/account  — create bank account');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
