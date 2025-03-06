module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    testMatch: ['**/tests/**/*.test.ts'],
    collectCoverage: true,
    collectCoverageFrom: [
      'src/**/*.{ts,tsx}',
      '!src/index.ts',
      '!src/db/**/*.ts'
    ],
    coverageDirectory: 'coverage',
    coverageReporters: ['text', 'lcov']
  };