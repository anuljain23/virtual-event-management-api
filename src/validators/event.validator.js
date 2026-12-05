// Validate event fields, UUIDs, partial updates, and listing query parameters.

import Joi from 'joi';

// Date.parse can normalize invalid dates, so compare the normalized value to the input.
const date = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom((value, helpers) => {
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value)
    return helpers.error('any.invalid');
  return value;
});
const fields = {
  title: Joi.string().trim().min(2).max(150),
  description: Joi.string().trim().min(1).max(2000),
  date,
  time: Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/),
  timezone: Joi.string().max(100).custom((value, helpers) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value });
      return value;
    }
    catch {
      return helpers.error('any.invalid');
    }
  })
};
export const createEventSchema = Joi.object({
  ...fields, title: fields.title.required(), description: fields.description.required(),
  date: date.required(), time: fields.time.required(), timezone: fields.timezone.default('Asia/Kolkata')
}).required();

// Reject empty updates and unknown fields to avoid mass assignment.
export const updateEventSchema = Joi.object(fields).min(1).required();
export const eventIdSchema = Joi.object({ id: Joi.string().guid({ version: ['uuidv4'] }).required() }).required();

// Bound the page size and restrict sorting to known event fields.
export const listEventSchema = Joi.object({
  page: Joi.number().integer().min(1).max(Number.MAX_SAFE_INTEGER).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().trim().min(1).max(100), date,
  upcoming: Joi.boolean(), sortBy: Joi.string().valid('date', 'title', 'createdAt').default('date'),
  order: Joi.string().valid('asc', 'desc').default('asc')
});
