// Convert known application and request errors into consistent, safe HTTP responses.

import { ApiError } from '../utils/apiError.js';
export function createErrorHandler(logger = console) {
  return (error, _req, res, next) => {
    if (res.headersSent) return next(error);

    // Expected errors retain their status and stable error code.
    if (error instanceof ApiError) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
        code: error.code,
        ...(error.details ? { details: error.details } : {})
      });
    }

    // Map common Express parsing failures to client errors.
    if (error.type === 'entity.parse.failed')
      return res.status(400).json({ success: false, message: 'Invalid JSON body', code: 'INVALID_JSON' });
    if (error.type === 'entity.too.large')
      return res.status(413).json({ success: false, message: 'Request body too large', code: 'PAYLOAD_TOO_LARGE' });
    if (error.status === 415)
      return res.status(415).json({ success: false, message: 'Unsupported request encoding', code: 'UNSUPPORTED_ENCODING' });
    if (error instanceof URIError && error.status === 400)
      return res.status(400).json({ success: false, message: 'Invalid URL encoding', code: 'INVALID_URL' });
    // Do not log raw request bodies, tokens, credentials or provider error objects.
    logger.error('Unexpected request error', { name: error.name });
    return res.status(500).json({ success: false, message: 'Internal server error', code: 'INTERNAL_ERROR' });
  };
}
