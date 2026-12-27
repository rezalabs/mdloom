import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";

export default defineConfig({
    plugins: [
        sveltekit({
            preprocess: vitePreprocess(),
            adapter: adapter({
                pages: "build",
                assets: "build",
                fallback: "404.html",
                precompress: false,
                strict: true,
            }),
            paths: {
                base: "/mdloom",
                // The 404 fallback is served for unknown paths, where relative
                // asset URLs would resolve against the missing page directory.
                relative: false,
            },
            prerender: {
                handleHttpError: "warn",
            },
            csp: {
                directives: {
                    "default-src": ["self"],
                    "object-src": ["none"],
                    "base-uri": ["self"],
                    "script-src": ["self", "unsafe-inline"],
                    "style-src": ["self", "unsafe-inline"],
                    "font-src": ["self", "data:"],
                    "img-src": ["self", "data:", "blob:"],
                    "connect-src": ["self"],
                },
            },
        }),
    ],
    server: {
        port: 27543,
        strictPort: true,
    },
    preview: {
        port: 31007,
        strictPort: true,
    },
    test: {
        include: ["src/**/*.test.ts"],
        environment: "node",
        globals: true,
    },
    build: {
        chunkSizeWarningLimit: 2000,
    },
});