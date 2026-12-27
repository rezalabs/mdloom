import { version } from "$app/env";
import { assets, immutable, prerendered } from "$app/manifest";
import { self } from "$app/service-worker";

// Ties the cache to the build so a new deployment installs into a fresh cache:
// a random name would make every worker restart open an empty cache and drop
// the app out of offline use.
const CACHE_NAME = `mdloom-cache-${version}`;

// Manifest paths are relative to the base path, and the worker script itself
// always sits at the base, so resolving against it yields the absolute URLs the
// fetch handler matches. `resolve` and `asset` from $app/paths are typed against
// the known route and static-file unions, which the generated build filenames
// are not part of.
const BASE_URL = new URL("./", self.location.href);

function toUrl(path: string): string {
    return new URL(path, BASE_URL).href;
}

/**
 * Files left out of the install download: font formats no supported browser asks
 * for, and scripts most readers never need. Those that are used get cached then.
 */
const ON_DEMAND = /\.(?:ttf|woff)$|-(?:cyrillic|cyrillic-ext|greek|greek-ext|vietnamese)-/;

const PRECACHE_URLS = [
    ...immutable.filter((entry) => !ON_DEMAND.test(entry.path)).map((entry) => toUrl(entry.path)),
    ...assets.map((entry) => toUrl(entry.path)),
    ...prerendered.map((entry) => toUrl(entry.path)),
];

self.addEventListener("install", (event) => {
    async function install(): Promise<void> {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(PRECACHE_URLS);
    }

    event.waitUntil(install());
});

self.addEventListener("activate", (event) => {
    async function activate(): Promise<void> {
        const keys = await caches.keys();
        for (const key of keys) {
            if (key !== CACHE_NAME) {
                await caches.delete(key);
            }
        }
    }

    event.waitUntil(activate());
});

self.addEventListener("fetch", (event) => {
    // Only GET responses can be stored, and only they are served from the cache.
    if (event.request.method !== "GET") return;

    async function fetchAndCache(request: Request): Promise<Response> {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);

        if (cached) {
            return cached;
        }

        const response = await fetch(request);
        if (response.ok) {
            await cache.put(request, response.clone());
        }

        return response;
    }

    event.respondWith(fetchAndCache(event.request));
});
