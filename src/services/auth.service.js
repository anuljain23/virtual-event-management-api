// Handle password hashing, login, and token verification independently of HTTP.

import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { ApiError } from '../utils/apiError.js';
import { createUser, publicUser } from '../models/user.model.js';
const issuer = 'virtual-event-management-api';
const audience = 'virtual-event-users';
// A dummy hash avoids an immediate response for nonexistent accounts.
// It is not a credential or a usable account password.
export function createAuthService(store, config, clock = Date.now) {
  let dummyHashPromise;
  const duplicate = () => new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'Email is already registered');
  const unauthorized = () => new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  return {
    async register({ name, email, password, role }) {
      // The email index provides a fast, unique account lookup.
      if (store.emailIndex.has(email)) throw duplicate();
      const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
      // Recheck after hashing because another registration may have completed.
      if (store.emailIndex.has(email)) throw duplicate();
      const user = createUser({ name, email, passwordHash, role }, clock());
      store.users.set(user.id, user);
      store.emailIndex.set(email, user.id);
      return publicUser(user);
    },

    async login({ email, password }) {
      const user = store.users.get(store.emailIndex.get(email));
      if (!user) {
        dummyHashPromise ??= bcrypt.hash('not-a-real-account-password', config.bcryptRounds);
        await bcrypt.compare(password, await dummyHashPromise);
        throw unauthorized();
      }
      if (!(await bcrypt.compare(password, user.passwordHash))) throw unauthorized();

      // Include only the user's ID in the token; resolve their current role on each request.
      const token = jwt.sign({ sub: user.id }, config.jwtSecret, {
        algorithm: 'HS256', issuer, audience, expiresIn: config.jwtExpiresIn
      });
      return { token, tokenType: 'Bearer', user: publicUser(user) };
    },

    // Verify signature, expiry, issuer and audience before retrieving the account.
    authenticate(token) {
      let payload;
      try {
        payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], issuer, audience });
      } catch {
        throw new ApiError(401, 'INVALID_TOKEN', 'Invalid or expired access token');
      }
      const user = store.users.get(payload.sub);
      if (!user) throw new ApiError(401, 'INVALID_TOKEN', 'User no longer exists');
      return user;
    }
  };
}
