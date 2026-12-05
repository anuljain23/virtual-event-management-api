export default {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  transform: {},
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  coverageProvider: 'v8',
  coverageReporters: ['text', 'html', 'lcov'],
  clearMocks: true
};
