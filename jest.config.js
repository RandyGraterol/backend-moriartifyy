/** @type {import('ts-jest').JestConfigWithTsJest} */
export default {
  preset: 'ts-jest/presets/default-esm',
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^@models/index\\.js$': '<rootDir>/src/models/index.ts',
    '^@models/(.*)\\.(js|ts)$': '<rootDir>/src/models/$1',
    '^@controllers/(.*)\\.(js|ts)$': '<rootDir>/src/controllers/$1',
    '^@middlewares/(.*)\\.(js|ts)$': '<rootDir>/src/middlewares/$1',
    '^@services/(.*)\\.(js|ts)$': '<rootDir>/src/services/$1',
    '^@utils/(.*)\\.(js|ts)$': '<rootDir>/src/utils/$1',
    '^@config/(.*)\\.(js|ts)$': '<rootDir>/src/config/$1',
    '^@routes/(.*)\\.(js|ts)$': '<rootDir>/src/routes/$1',
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        useESM: true,
      },
    ],
  },
  testMatch: ['**/__tests__/**/*.test.ts', '**/*.test.ts'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
  ],
  coverageDirectory: 'coverage',
  verbose: true,
};
