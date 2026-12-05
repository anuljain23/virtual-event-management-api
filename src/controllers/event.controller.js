// Translate event operations into HTTP responses and coordinate registration notifications.

import { respond } from '../utils/apiResponse.js';
export function createEventController(events, email, logger = console) {
  const listResponse = (res, result) => respond(
    res,
    200,
    'Events retrieved',
    result.data,
    result.meta
  );
  return {
    list(req, res) {
      return listResponse(res, events.list(req.validated.query));
    },

    myEvents(req, res) {
      return listResponse(res, events.myEvents(req.user, req.validated.query));
    },

    myRegistrations(req, res) {
      return listResponse(res, events.myRegistrations(req.user, req.validated.query));
    },

    detail(req, res) {
      return respond(res, 200, 'Event retrieved', events.detail(req.validated.params.id));
    },

    create(req, res) {
      return respond(
        res,
        201,
        'Event created successfully',
        events.create(req.validated.body, req.user)
      );
    },

    update(req, res) {
      return respond(
        res,
        200,
        'Event updated successfully',
        events.update(req.validated.params.id, req.validated.body, req.user)
      );
    },

    remove(req, res) {
      return respond(
        res,
        200,
        'Event deleted successfully',
        events.remove(req.validated.params.id, req.user)
      );
    },

    // Save the registration before attempting the asynchronous notification.
    async register(req, res) {
      const result = events.register(req.validated.params.id, req.user);
      let notification;
      try {
        notification = await email.sendRegistration(req.user, result.event);
      } catch {
        // Email delivery failure does not roll back a successful registration.
        logger.warn('Registration saved; email notification failed', { eventId: result.event.id });
        notification = { status: 'failed' };
      }
      return respond(res, 201, 'Event registration successful', { ...result, notification });
    },

    cancel(req, res) {
      return respond(
        res,
        200,
        'Registration cancelled',
        events.cancel(req.validated.params.id, req.user)
      );
    },

    participants(req, res) {
      return respond(
        res,
        200,
        'Participants retrieved',
        events.participants(req.validated.params.id, req.user)
      );
    }
  };
}
