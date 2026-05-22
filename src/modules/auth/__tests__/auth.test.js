/**
 * Auth integration tests
 * Uses supertest against the Express app with a real test DB.
 *
 * Set TEST_DATABASE_URL in .env.test to a separate test database.
 */

const request = require('supertest');
const app = require('../../../app');
const prisma = require('../../../database/prisma');

// Clean up test data after all tests
afterAll(async () => {
  await prisma.auditLog.deleteMany({});
  await prisma.account.deleteMany({});
  await prisma.customer.deleteMany({ where: { email: { contains: '@test.gapuya' } } });
  await prisma.$disconnect();
});

describe('POST /api/auth/register', () => {
  const validPayload = {
    firstName: 'Jane',
    lastName: 'Smith',
    email: 'jane.smith@test.gapuya',
    phone: '08099991111',
    dob: '1995-04-12',
    password: 'SecurePass1',
  };

  it('registers a new customer successfully', async () => {
    const res = await request(app).post('/api/auth/register').send(validPayload);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('accessToken');
    expect(res.body.data).toHaveProperty('refreshToken');
    expect(res.body.data.customer).not.toHaveProperty('password');
  });

  it('rejects duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send(validPayload);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CONFLICT');
  });

  it('rejects invalid email format', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload, email: 'not-an-email', phone: '08099992222' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects weak password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload, email: 'other@test.gapuya', phone: '08099993333', password: 'weak' });
    expect(res.status).toBe(400);
  });

  it('rejects invalid Nigerian phone number', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload, email: 'other2@test.gapuya', phone: '123456789' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  it('returns tokens with valid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'jane.smith@test.gapuya', password: 'SecurePass1' });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('accessToken');
  });

  it('rejects invalid password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'jane.smith@test.gapuya', password: 'WrongPassword1' });
    expect(res.status).toBe(401);
  });

  it('rejects unknown email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.gapuya', password: 'SecurePass1' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  let token;

  beforeAll(async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'jane.smith@test.gapuya', password: 'SecurePass1' });
    token = res.body.data.accessToken;
  });

  it('returns profile for authenticated customer', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('jane.smith@test.gapuya');
    expect(res.body.data).not.toHaveProperty('password');
  });

  it('rejects unauthenticated request', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('rejects invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.token.here');
    expect(res.status).toBe(401);
  });
});
