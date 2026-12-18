import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    testTimeout: 20000,
    env: {
      DATABASE_URL:
        'postgresql://reaksi_app:axFxDrMYfqLiy+kyEfSoEufSyScp9tgZewFYTUNKBF0=@localhost:5433/reaksi_corp_test?schema=public',
      JWT_SECRET:
        'LztBxUPBHStHT7d2G4rxb/zFWME8BScJKg1p0rz6apDKYpxXwhJdImDW8l8n7uKk',
      JWT_EXPIRES_IN: '1d',
    },
  },
});
