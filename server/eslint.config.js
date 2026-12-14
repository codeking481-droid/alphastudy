import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Server ESLint (flat config). Previously there was no config matching
// .ts files at all, so `npm run lint` errored with "all files ignored"
// and the server effectively had no lint. This lints src/ and tests/
// with the TypeScript parser; `npm run lint` uses --max-warnings 0.
export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'src/db/migrations/**'],
  },
  {
    files: ['src/**/*.ts', 'tests/**/*.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      // The generic entity/repository layer is intentionally dynamic
      // (Base44-style CRUD over arbitrary entity shapes, Fastify request
      // augmentation, Drizzle tables passed generically). `any` there is
      // a deliberate boundary type, guarded by strict `tsc --noEmit`
      // everywhere else; flagging every occurrence would be noise, not
      // signal. All other recommended rules stay on.
      '@typescript-eslint/no-explicit-any': 'off',
      // Unused vars are errors, but underscore-prefixed names are the
      // deliberate "omit this field" destructuring idiom (entity update
      // strips id/userId that way).
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
    },
  },
);
