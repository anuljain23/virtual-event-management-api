import { Router } from 'express';
import { validate } from '../middlewares/validate.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { createEventSchema, updateEventSchema, eventIdSchema, listEventSchema } from '../validators/event.validator.js';
export function createEventRouter(controller, authenticate) {
  const router = Router();
  const organizer = requireRole('organizer');
  const attendee = requireRole('attendee');
  const id = validate(eventIdSchema, 'params');
  const query = validate(listEventSchema, 'query');
  router.get('/', authenticate, query, controller.list);
  router.post('/', authenticate, organizer, validate(createEventSchema), controller.create);
  // Static paths must be declared before parameterized routes.
  router.get('/my-events', authenticate, organizer, query, controller.myEvents);
  router.get('/my-registrations', authenticate, attendee, query, controller.myRegistrations);
  router.get('/:id', authenticate, id, controller.detail);
  router.put('/:id', authenticate, organizer, id, validate(updateEventSchema), controller.update);
  router.delete('/:id', authenticate, organizer, id, controller.remove);
  router.get('/:id/participants', authenticate, organizer, id, controller.participants);
  router.post('/:id/register', authenticate, attendee, id, controller.register);
  router.delete('/:id/register', authenticate, attendee, id, controller.cancel);
  return router;
}
