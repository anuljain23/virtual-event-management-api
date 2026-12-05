// Verify core business rules using Node's built-in test runner without npm dependencies.

// This supplemental suite runs even without npm packages installed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/store/memory.store.js';
import { createEventService } from '../src/services/event.service.js';
import { createEmailService } from '../src/services/email.service.js';
import { createUser, publicUser } from '../src/models/user.model.js';
import { eventTimestamp } from '../src/utils/eventTime.js';
const now = Date.parse('2030-01-01T00:00:00Z');
const payload = {
  title: 'AWS Workshop',
  description: 'Learn serverless',
  date: '2030-12-20',
  time: '10:00',
  timezone: 'Asia/Kolkata'
};

// Build minimal in-memory fixtures without Express or npm packages.
function setup() {
  const store = createStore();
  const service = createEventService(store, () => now);
  const organizer = { id: 'o1', role: 'organizer' };
  const attendee = {
    id: 'a1',
    role: 'attendee',
    name: 'Attendee',
    email: 'a@example.com',
    passwordHash: 'hidden'
  };
  store.users.set(attendee.id, attendee);
  const event = service.create(payload, organizer);
  return { store, service, organizer, attendee, event };
}
const code = (value) => (error) => error.code === value;

test(
  'valid local event time converts to UTC',
  () => assert.equal(
    new Date(eventTimestamp('2030-12-20', '10:00', 'Asia/Kolkata')).toISOString(),
    '2030-12-20T04:30:00.000Z'
  )
);

test(
  'invalid calendar date rejected',
  () => assert.throws(
    () => eventTimestamp('2030-02-30', '10:00', 'UTC'),
    code('INVALID_EVENT_TIME')
  )
);

test(
  'invalid wall clock rejected',
  () => assert.throws(
    () => eventTimestamp('2030-12-20', '24:00', 'UTC'),
    code('INVALID_EVENT_TIME')
  )
);

test(
  'invalid zone rejected',
  () => assert.throws(
    () => eventTimestamp('2030-12-20', '10:00', 'Fake/Zone'),
    code('INVALID_EVENT_TIME')
  )
);

test(
  'DST nonexistent time rejected',
  () => assert.throws(
    () => eventTimestamp('2026-03-08', '02:30', 'America/New_York'),
    code('INVALID_EVENT_TIME')
  )
);

test(
  'DST ambiguous time uses earlier instant',
  () => assert.equal(
    new Date(eventTimestamp('2026-11-01', '01:30', 'America/New_York')).toISOString(),
    '2026-11-01T05:30:00.000Z'
  )
);

test('create and retrieve event', () => {
  const { service, event } = setup();
  assert.deepEqual(service.detail(event.id), event);
});

test('attendee cannot create', () => {
  const { service, attendee } = setup();
  assert.throws(() => service.create(payload, attendee), code('FORBIDDEN'));
});

test('past event rejected', () => {
  const { service, organizer } = setup();
  assert.throws(
    () => service.create({ ...payload, date: '2029-01-01' }, organizer),
    code('EVENT_IN_PAST')
  );
});

test('partial update preserves other fields', () => {
  const { service, organizer, event } = setup();
  const updated = service.update(event.id, { title: 'New title' }, organizer);
  assert.equal(updated.description, event.description);
  assert.equal(updated.startsAt, event.startsAt);
});

test('rescheduling recalculates UTC time', () => {
  const { service, organizer, event } = setup();
  assert.equal(
    service.update(event.id, { time: '12:00' }, organizer).startsAt,
    '2030-12-20T06:30:00.000Z'
  );
});

test('non-owner cannot update or delete', () => {
  const { service, event } = setup();
  const other = { id: 'o2', role: 'organizer' };
  assert.throws(() => service.update(event.id, { title: 'No' }, other), code('FORBIDDEN'));
  assert.throws(() => service.remove(event.id, other), code('FORBIDDEN'));
});

test(
  'unknown event rejected',
  () => assert.throws(() => setup().service.detail('missing'), code('EVENT_NOT_FOUND'))
);

test('search and pagination use all records', () => {
  const { service, organizer } = setup();
  service.create({ ...payload, title: 'Another AWS event' }, organizer);
  service.create({ ...payload, title: 'Node', description: 'Node' }, organizer);
  const result = service.list({ search: 'AWS', page: 2, limit: 1, sortBy: 'title' });
  assert.equal(result.meta.total, 2);
  assert.equal(result.data[0].title, 'AWS Workshop');
});

test('date, upcoming and sorting work', () => {
  const { service, organizer } = setup();
  service.create({ ...payload, title: 'Earlier', date: '2030-01-20' }, organizer);
  assert.equal(service.list({ date: '2030-01-20', upcoming: true }).meta.total, 1);
  assert.equal(service.list({ order: 'desc' }).data[0].title, 'AWS Workshop');
});

test('registration stores a user reference and hides participant data', () => {
  const { service, attendee, event } = setup();
  const result = service.register(event.id, attendee);
  assert.equal(result.registration.userId, attendee.id);
  assert.equal(result.event.participantCount, 1);
  assert.ok(!Object.hasOwn(result.event, 'participants'));
});

test('duplicate registration rejected', () => {
  const { service, attendee, event } = setup();
  service.register(event.id, attendee);
  assert.throws(() => service.register(event.id, attendee), code('ALREADY_REGISTERED'));
});

test('organizer cannot register', () => {
  const { service, organizer, event } = setup();
  assert.throws(() => service.register(event.id, organizer), code('FORBIDDEN'));
});

test('past event cannot be registered', () => {
  const { store, service, attendee, event } = setup();
  store.events.get(event.id).startsAt = '2029-01-01T00:00:00Z';
  assert.throws(() => service.register(event.id, attendee), code('EVENT_IN_PAST'));
});

test('owner participant list omits hash', () => {
  const { service, attendee, organizer, event } = setup();
  service.register(event.id, attendee);
  const [p] = service.participants(event.id, organizer);
  assert.equal(p.email, attendee.email);
  assert.ok(!Object.hasOwn(p, 'passwordHash'));
});

test('registration cancellation limited to attendee identity', () => {
  const { service, attendee, event } = setup();
  service.register(event.id, attendee);
  assert.throws(
    () => service.cancel(event.id, { id: 'a2', role: 'attendee' }),
    code('REGISTRATION_NOT_FOUND')
  );
  service.cancel(event.id, attendee);
  assert.equal(service.myRegistrations(attendee, {}).meta.total, 0);
});

test('event deletion removes associated registration', () => {
  const { service, attendee, organizer, event } = setup();
  service.register(event.id, attendee);
  assert.equal(service.myRegistrations(attendee, {}).meta.total, 1);
  service.remove(event.id, organizer);
  assert.equal(service.myRegistrations(attendee, {}).meta.total, 0);
});

test('owned event listings isolate owners', () => {
  const { service, organizer } = setup();
  service.create(payload, { id: 'other', role: 'organizer' });
  assert.equal(service.myEvents(organizer, {}).meta.total, 1);
});

test('store instances isolated', () => {
  setup();
  assert.equal(createStore().events.size, 0);
});

test('user response redacts password hash', () => {
  const user = createUser(
    { name: 'User', email: 'user@example.com', passwordHash: 'hash', role: 'attendee' },
    now
  );
  assert.ok(!Object.hasOwn(publicUser(user), 'passwordHash'));
});

test('email includes attendee and event details', async () => {
  const { attendee, event } = setup();
  const service = createEmailService({ sendMail: async (mail) => {
    assert.equal(mail.to, attendee.email);
    assert.ok(mail.text.includes(event.title));
    assert.ok(mail.text.includes(event.timezone));
    return { accepted: [attendee.email] };
  } }, { mailMode: 'smtp', mailFrom: 'sender@example.com' });
  assert.deepEqual(await service.sendRegistration(attendee, event), { status: 'sent' });
});

test('preview never claims delivery', async () => {
  const { attendee, event } = setup();
  const service = createEmailService(
    { sendMail: async () => ({}) },
    { mailMode: 'preview', mailFrom: 'sender@example.com' }
  );
  assert.deepEqual(await service.sendRegistration(attendee, event), { status: 'preview' });
});

test('mail rejection propagates', async () => {
  const { attendee, event } = setup();
  const service = createEmailService(
    { sendMail: async () => ({ accepted: [] }) },
    { mailMode: 'smtp', mailFrom: 'sender@example.com' }
  );
  await assert.rejects(service.sendRegistration(attendee, event), /did not accept/);
});
