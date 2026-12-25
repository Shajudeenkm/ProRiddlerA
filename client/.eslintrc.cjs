module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
  ],
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  settings: { react: { version: '19' } },
  plugins: ['react', 'react-hooks'],
  rules: {
    // React 19 — no need to import React for JSX
    'react/react-in-jsx-scope': 'off',
    // Allow prop-types to be skipped (we use Joi server-side + runtime validation)
    'react/prop-types': 'warn',
    'no-unused-vars': 'warn',
    'no-console': 'warn',
  },
};