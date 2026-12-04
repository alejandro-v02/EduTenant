/** @type {import('jest').Config} */
module.exports = {
  rootDir: 'src',
  testEnvironment: 'node',
  moduleFileExtensions: ['ts', 'js', 'json'],
  testRegex: '\\.spec\\.ts$',
  transform: {
    '^.+\.ts$': 'ts-jest',
  },
  // Cada prueba arranca con los dobles limpios.
  clearMocks: true,
  restoreMocks: true,
  collectCoverageFrom: [
    '**/*.ts',
    '!**/*.spec.ts',
    '!**/*.module.ts',
    '!**/*.dto.ts',
    '!**/*.orm-entity.ts',
    '!pruebas/**',
    '!main.ts',
  ],
  coverageDirectory: '../coverage',
};
