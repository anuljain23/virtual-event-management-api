// Create event records and expose a safe summary without participant identifiers.

import { randomUUID } from 'node:crypto';
import { eventTimestamp } from '../utils/eventTime.js';
export function createEvent(input, organizerId, now) {
  const timestamp = new Date(now).toISOString();
  return {
    id: randomUUID(), ...input, organizerId, participants: [],
    startsAt: new Date(eventTimestamp(input.date, input.time, input.timezone)).toISOString(),
    createdAt: timestamp, updatedAt: timestamp
  };
}
// Participant identifiers are not exposed in general event responses.
export function publicEvent(event) {
  const { participants, ...details } = event;
  return { ...details, participantCount: participants.length };
}
