const { z } = require('zod');

const registerSchema = z.object({
  firstName: z.string().min(2).max(50).trim(),
  lastName: z.string().min(2).max(50).trim(),
  email: z.string().email().toLowerCase(),
  phone: z
    .string()
    .regex(/^(\+234|0)[789][01]\d{8}$/, 'Invalid Nigerian phone number format (e.g., 08012345678)'),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
});

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

const submitKycSchema = z.object({
  kycType: z.enum(['BVN', 'NIN']),
  kycId: z.string().min(10).max(11).regex(/^\d+$/, 'KYC ID must be numeric'),
});

module.exports = { registerSchema, loginSchema, refreshTokenSchema, submitKycSchema };
