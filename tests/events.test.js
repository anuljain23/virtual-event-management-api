// Exercise CRUD, event ownership, listing filters, pagination, and invalid requests.

import { describe, test, expect, beforeEach } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import { fixture, futureEvent } from './setup.js';

describe('Event CRUD, listing and ownership', () => {
  let f, organizer, attendee;
  beforeEach(async () => {
    f = fixture();
    organizer = await f.account('organizer');
    attendee = await f.account('attendee');
  });

  test('create and retrieve an event', async () => {
    const e = await f.event(organizer);
    expect(e.organizerId).toBe(organizer.id);
    expect(e.startsAt).toBe('2030-12-20T04:30:00.000Z');
    const r = await f.auth(f.api.get(`/events/${e.id}`), attendee).expect(200);
    expect(r.body.data).toEqual(e);
    expect(r.body.data).not.toHaveProperty('participants');
  });

  test('attendees cannot create, update or delete', async () => {
    const e = await f.event(organizer);
    await f.auth(f.api.post('/events'), attendee).send(futureEvent).expect(403);
    await f.auth(f.api.put(`/events/${e.id}`), attendee).send({ title: 'Changed' }).expect(403);
    await f.auth(f.api.delete(`/events/${e.id}`), attendee).expect(403);
  });

  test('organizer cannot update/delete another organizer event', async () => {
    const other = await f.account('organizer', 'other');
    const e = await f.event(organizer);
    await f.auth(f.api.put(`/events/${e.id}`), other).send({ title: 'Changed' }).expect(403);
    await f.auth(f.api.delete(`/events/${e.id}`), other).expect(403);
  });

  test('partial PUT preserves fields and supports rescheduling', async () => {
    const e = await f.event(organizer);
    const r = await f.auth(f.api.put(`/events/${e.id}`), organizer).send({ description: 'New description' }).expect(200);
    expect(r.body.data).toMatchObject({ title: e.title, description: 'New description', startsAt: e.startsAt });
    const s = await f.auth(f.api.put(`/events/${e.id}`), organizer).send({ time: '12:00' }).expect(200);
    expect(s.body.data.startsAt).toBe('2030-12-20T06:30:00.000Z');
  });

  test('delete then get returns 404', async () => {
    const e = await f.event(organizer);
    await f.auth(f.api.delete(`/events/${e.id}`), organizer).expect(200);
    await f.auth(f.api.get(`/events/${e.id}`), attendee).expect(404);
  });

  test.each([
    { title: '' },
    { description: '' },
    { date: '2030-02-30' },
    { date: '2029-12-31' },
    { time: '25:00' },
    { timezone: 'Invalid/Zone' },
    { organizerId: 'spoofed' },
    { participants: [] }
  ])('rejects invalid event input %j', async (patch) => {
    await f.auth(f.api.post('/events'), organizer).send({ ...futureEvent, ...patch }).expect(400);
  });

  test('rejects empty and mass-assignment updates', async () => {
    const e = await f.event(organizer);
    for (const body of [{}, { organizerId: attendee.id }, { participants: [] }, { date: '2029-01-01' }]) await f.auth(f.api.put(`/events/${e.id}`), organizer).send(body).expect(400);
  });

  test('invalid id is 400 and valid unknown id is 404', async () => {
    await f.auth(f.api.get('/events/invalid'), attendee).expect(400);
    await f.auth(f.api.get(`/events/${randomUUID()}`), attendee).expect(404);
  });

  test('pagination, search, date, sort and empty page', async () => {
    await f.event(organizer, { title: 'Zebra AWS', date: '2030-11-01' });
    await f.event(organizer, { title: 'Alpha AWS' });
    await f.event(organizer, { title: 'Node workshop', description: 'Node only' });
    const r = await f.auth(
      f.api.get('/events?search=AWS&sortBy=title&order=asc&page=1&limit=1'),
      attendee
    ).expect(200);
    expect(r.body.data[0].title).toBe('Alpha AWS');
    expect(r.body.meta).toEqual({ page: 1, limit: 1, total: 2, totalPages: 2 });
    const d = await f.auth(
      f.api.get('/events?date=2030-11-01&upcoming=true'),
      attendee
    ).expect(200);
    expect(d.body.data).toHaveLength(1);
    const empty = await f.auth(f.api.get('/events?page=99'), attendee).expect(200);
    expect(empty.body.data).toEqual([]);
  });

  test.each(['page=0', 'limit=101', 'upcoming=maybe', 'sortBy=invalid', 'order=sideways', 'unknown=1'])('invalid query: %s', async (query) => {
    await f.auth(f.api.get(`/events?${query}`), attendee).expect(400);
  });

  test('my-events returns only owned events; attendees denied', async () => {
    const other = await f.account('organizer', 'other');
    const own = await f.event(organizer);
    await f.event(other);
    const r = await f.auth(f.api.get('/events/my-events'), organizer).expect(200);
    expect(r.body.data.map((e) => e.id)).toEqual([own.id]);
    await f.auth(f.api.get('/events/my-events'), attendee).expect(403);
  });
});
