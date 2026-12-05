// Validate and normalize authentication input, including bcrypt's password byte limit.

import Joi from 'joi';
const email = Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(254).required();

// bcrypt accepts at most 72 UTF-8 bytes; character count alone is insufficient.
const password = Joi.string().min(8).custom((value, helpers) => Buffer.byteLength(value, 'utf8') > 72 ? helpers.error('any.invalid') : value).messages({ 'any.invalid': 'Password must not exceed 72 UTF-8 bytes' }).required();
export const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(), email, password,
  role: Joi.string().valid('organizer', 'attendee').default('attendee')
}).required();
export const loginSchema = Joi.object({ email, password }).required();
