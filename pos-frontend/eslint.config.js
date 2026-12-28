import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

const settings = { react: { version: '18.3' } }

const plugins = {
  react,
  'react-hooks': reactHooks,
  'react-refresh': reactRefresh,
}

const sharedRules = {
  ...js.configs.recommended.rules,
  ...react.configs.recommended.rules,
  ...react.configs['jsx-runtime'].rules,
  ...reactHooks.configs.recommended.rules,
  'react/jsx-no-target-blank': 'off',
  'react-refresh/only-export-components': [
    'warn',
    { allowConstantExport: true },
  ],
}

// `shared/` must stay usable by every feature, so it may never import from
// `features/` (which would make it depend on the very code that depends on it).
const noFeaturesImportFromShared = {
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        {
          group: ['@/features/*', '@/features/**', '../features/*', '../features/**'],
          message: 'shared/ must not import from features/ — move the shared code here instead, or keep it in its feature.',
        },
      ],
    },
  ],
}

export default [
  { ignores: ['dist'] },
  {
    files: ['src/shared/**/*.{js,jsx}'],
    rules: noFeaturesImportFromShared,
  },
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: noFeaturesImportFromShared,
  },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    settings,
    plugins,
    rules: sharedRules,
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
      parser: tseslint.parser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
        // Type information for the no-unsafe-* rules.
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings,
    plugins: { ...plugins, '@typescript-eslint': tseslint.plugin },
    rules: {
      ...sharedRules,
      // TypeScript reports these itself.
      'no-undef': 'off',
      'no-redeclare': 'off',
      'react/prop-types': 'off',
      // The core rule misreads type-only syntax.
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'warn',
      '@typescript-eslint/no-unsafe-member-access': 'warn',
      '@typescript-eslint/explicit-function-return-type': [
        'warn',
        { allowExpressions: true },
      ],
    },
  },
]
