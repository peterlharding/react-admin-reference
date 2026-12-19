import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
    {ignores: ['dist/**']},
    js.configs.recommended,
    ...tseslint.configs.recommended,
    jsxA11y.flatConfigs.recommended,
    reactHooks.configs.flat.recommended,
    {
        languageOptions: {
            globals: {...globals.browser, ...globals.node},
        },
        rules: {
            // Debugging output stays out of the app (and of the user's console); warn and error are for real problems.
            'no-console': ['error', {allow: ['warn', 'error']}],
            // Unused code is removed, or prefixed with _ where it has to be there.
            '@typescript-eslint/no-unused-vars': ['error', {
                argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true,
            }],
            '@typescript-eslint/consistent-type-imports': 'error',
        },
    },
);
