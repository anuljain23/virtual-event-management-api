// A fresh store per application instance keeps tests isolated.
export function createStore() {
  return { users: new Map(), events: new Map(), emailIndex: new Map() };
}
