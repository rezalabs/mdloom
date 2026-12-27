import js from "@eslint/js";
import svelte from "eslint-plugin-svelte";
import globals from "globals";
import tseslint from "typescript-eslint";

/** @type {import('eslint').Linter.Config[]} */
export default [
	// Ignore common patterns
	{
		ignores: [
			"build/",
			".svelte-kit/",
			"node_modules/",
			"dist/",
			".pi/",
			"*.config.js",
			"*.config.ts",
			"*.timestamp-*",
		],
	},

	// Base JS config
	js.configs.recommended,

	// TypeScript config
	...tseslint.configs.recommended,

	// Svelte config
	...svelte.configs["flat/recommended"],
	{
		files: ["**/*.svelte"],
		languageOptions: {
			parserOptions: {
				parser: tseslint.parser,
			},
			globals: {
				...globals.browser,
			},
		},
	},

	// Global overrides
	{
		languageOptions: {
			globals: {
				...globals.browser,
				...globals.node,
			},
		},
		rules: {
			// Style rules (relaxed for existing codebase)
			indent: ["off"],
			quotes: ["error", "double", { avoidEscape: true }],
			semi: ["error", "always"],
			"no-trailing-spaces": "off",
			"comma-dangle": ["off"],
			"object-curly-spacing": ["off"],
			"array-bracket-spacing": ["off"],
			"space-before-function-paren": ["off"],

			// Best practices
			"no-var": "error",
			"prefer-const": ["off"],
			eqeqeq: ["off"],
			curly: ["off"],

			// Allow console for developer diagnostics; native dialogs are never used.
			"no-console": "off",
			"no-alert": "error",
			"no-undef": "error",

			// TypeScript specific
			"@typescript-eslint/no-unused-vars": [
				"warn",
				{
					argsIgnorePattern: "^_",
					caughtErrorsIgnorePattern: "^_",
					destructuredArrayIgnorePattern: "^_",
					varsIgnorePattern: "^_",
				},
			],
			"@typescript-eslint/no-explicit-any": "error",
		},
	},

	// Svelte-specific overrides
	{
		files: ["**/*.svelte"],
		rules: {
			"svelte/no-target-blank": "error",
			"svelte/no-at-html-tags": "off", // HTML rendering is intentional
			"svelte/no-unused-svelte-ignore": "off", // Allow svelte-ignore comments
			"svelte/require-each-key": "off", // Allow each without key in some cases
		},
	},
];
