// Manage event and participant business rules against the in-memory store.

import { ApiError } from '../utils/apiError.js';
import { createEvent, publicEvent } from '../models/event.model.js';
import { eventTimestamp } from '../utils/eventTime.js';

export function createEventService(store, clock = Date.now) {
  const get = (id) => {
    const event = store.events.get(id);
    if (!event) throw new ApiError(404, 'EVENT_NOT_FOUND', 'Event not found');
    return event;
  };
  const requireRole = (user, role) => {
    if (user.role !== role) throw new ApiError(403, 'FORBIDDEN', `${role} access required`);
  };

  // Both the organizer role and event ownership are required for privileged operations.
  const owned = (id, user) => {
    requireRole(user, 'organizer');
    const event = get(id);
    if (event.organizerId !== user.id) throw new ApiError(
      403,
      'FORBIDDEN',
      'Only the event owner can perform this action'
    );
    return event;
  };
  const requireFuture = (instant, now) => {
    if (instant <= now) throw new ApiError(
      400,
      'EVENT_IN_PAST',
      'Event must be scheduled in the future'
    );
  };

  // Reuse listing logic for all events, organizer events, and attendee registrations.
  function list(query, predicate = () => true) {
    const { page = 1, limit = 10, search, date, upcoming, sortBy = 'date', order = 'asc' } = query;
    const now = clock();
    let events = [...store.events.values()].filter(predicate);
    if (search) {
      const term = search.toLowerCase();
      events = events.filter((e) => `${e.title} ${e.description}`.toLowerCase().includes(term));
    }
    if (date) events = events.filter((e) => e.date === date);
    if (upcoming !== undefined) events = events.filter((e) => (Date.parse(e.startsAt) > now) === upcoming);

    // Sort before slicing the page; the ID provides a deterministic tie-breaker.
    const field = sortBy === 'date' ? 'startsAt' : sortBy;
    events.sort((a, b) => (a[field].localeCompare(b[field]) || a.id.localeCompare(b.id)) * (order === 'desc' ? -1 : 1));
    const total = events.length;
    return {
      data: events.slice((page - 1) * limit, page * limit).map(publicEvent),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  }
  return {
    list,
    detail: (id) => publicEvent(get(id)),

    create(input, user) {
      requireRole(user, 'organizer');
      const now = clock();
      const event = createEvent(input, user.id, now);
      requireFuture(Date.parse(event.startsAt), now);
      store.events.set(event.id, event);
      return publicEvent(event);
    },

    // A partial update preserves fields that were not supplied.
    update(id, input, user) {
      const event = owned(id, user);
      const now = clock();
      const next = { ...event, ...input };

      // Only recompute the scheduled instant when a scheduling field changes.
      if (['date', 'time', 'timezone'].some((field) => Object.hasOwn(input, field))) {
        const instant = eventTimestamp(next.date, next.time, next.timezone);
        requireFuture(instant, now);
        next.startsAt = new Date(instant).toISOString();
      }
      next.updatedAt = new Date(now).toISOString();
      store.events.set(id, next);
      return publicEvent(next);
    },

    remove(id, user) {
      owned(id, user);
      store.events.delete(id);
      return { id };
    },

    // Only attendees can join an upcoming event, once per account.
    register(id, user) {
      requireRole(user, 'attendee');
      const event = get(id);
      const now = clock();
      requireFuture(Date.parse(event.startsAt), now);
      if (event.participants.some((p) => p.userId === user.id)) throw new ApiError(
        409,
        'ALREADY_REGISTERED',
        'Already registered for this event'
      );
      // No await between checking and inserting: atomic within a single Node process.
      const registration = { userId: user.id, registeredAt: new Date(now).toISOString() };
      event.participants.push(registration);
      event.updatedAt = registration.registeredAt;
      return { event: publicEvent(event), registration };
    },

    // Cancel only the authenticated attendee's own registration.
    cancel(id, user) {
      requireRole(user, 'attendee');
      const event = get(id);
      const index = event.participants.findIndex((p) => p.userId === user.id);
      if (index === -1) throw new ApiError(404, 'REGISTRATION_NOT_FOUND', 'Registration not found');
      event.participants.splice(index, 1);
      event.updatedAt = new Date(clock()).toISOString();
      return { eventId: id };
    },

    // Resolve participant references only for the owner, without exposing password hashes.
    participants(id, user) {
      return owned(id, user).participants.map(({ userId, registeredAt }) => {
        const { name, email } = store.users.get(userId);
        return { userId, name, email, registeredAt };
      });
    },

    myEvents(user, query) {
      requireRole(user, 'organizer');
      return list(query, (e) => e.organizerId === user.id);
    },

    myRegistrations(user, query) {
      requireRole(user, 'attendee');
      return list(query, (e) => e.participants.some((p) => p.userId === user.id));
    }
  };
}
