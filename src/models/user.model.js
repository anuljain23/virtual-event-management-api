// Create user records and strip the password hash when returning a profile.

import { randomUUID } from 'node:crypto';
export function createUser({ name, email, passwordHash, role }, now) {
  const timestamp = new Date(now).toISOString();
  return {
    id: randomUUID(),
    name,
    email,
    passwordHash,
    role,
    createdAt: timestamp,
    updatedAt: timestamp
  };
}

// Never return stored password hashes in API payloads.
export function publicUser(user) {
  const { passwordHash: _passwordHash, ...profile } = user;
  return profile;
}
