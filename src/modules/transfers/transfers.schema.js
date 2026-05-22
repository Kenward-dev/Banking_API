const { z } = require('zod');

const transferSchema = z.object({
  to: z.string().min(10).max(10).regex(/^\d+$/, 'Account number must be 10 digits'),
  amount: z
    .string()
    .or(z.number())
    .transform((val) => parseFloat(val))
    .refine((val) => !isNaN(val) && val > 0, 'Amount must be a positive number'),
  narration: z.string().max(100).optional(),
});

module.exports = { transferSchema };
