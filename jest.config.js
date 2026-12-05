// Run ES module tests directly in Node and collect coverage from application code.

export default {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  transform: {},
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  coverageProvider: 'v8',
  coverageReporters: ['text', 'html', 'lcov'],
  clearMocks: true
};
