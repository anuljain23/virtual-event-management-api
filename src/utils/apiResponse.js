// Keep successful API responses consistent, with optional pagination metadata.

export function respond(res, status, message, data, meta) {
  return res.status(status).json({ success: true, message, data, ...(meta ? { meta } : {}) });
}
