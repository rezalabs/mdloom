import type { KnipConfig } from "knip";

const config: KnipConfig = {
    project: ["src/**/*.{ts,js,svelte}"],
    ignoreDependencies: ["tslib"],
    ignoreExportsUsedInFile: true,
    ignoreIssues: {
        "src/lib/types/**": ["types"],
    },
    rules: {
        binaries: "warn",
        dependencies: "error",
        devDependencies: "error",
        unlisted: "error",
        exports: "error",
        files: "error",
        nsExports: "error",
        nsTypes: "error",
        types: "error",
    },
};

export default config;
