import { randomUUID } from 'node:crypto';
export function createUser({ name, email, passwordHash, role }, now) {
  const timestamp = new Date(now).toISOString();
  return { id: randomUUID(), name, email, passwordHash, role, createdAt: timestamp, updatedAt: timestamp };
}
export function publicUser(user) {
  const { passwordHash: _passwordHash, ...profile } = user;
  return profile;
}
