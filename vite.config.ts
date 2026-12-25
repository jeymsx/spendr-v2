/// <reference types="vitest/config" />
import { lstatSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const MODULES = fileURLToPath(new URL('./node_modules', import.meta.url))
/** A copy of the repo that shares the main one's packages (scripts/tools/worktree.mjs). */
const shared = lstatSync(MODULES, { throwIfNoEntry: false })?.isSymbolicLink() ?? false

export default defineConfig({
  /* What Vite and Vitest bundle ahead is kept in node_modules by default, and
     each throws away what was made for another folder. Copies that share one
     would keep clearing it under each other, a running dev server included.
     It ends in node_modules so that lint and the rest leave it alone there too. */
  cacheDir: shared ? '.vite/node_modules' : undefined,
  resolve: {
    /* @/ is src/, for an import that leaves its own folder. The same alias is
       in tsconfig.json (paths) and in the website's Astro config, which builds
       some of the app's modules. Vitest reads it from here. */
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    // The fonts are served from node_modules, which a linked copy has outside its own folder.
    fs: shared ? { allow: [HERE, realpathSync(MODULES)] } : undefined,
    watch: {
      // scripts/ holds the AST checkers, which are run against src rather than
      // being part of it. Without this, editing one - or having one appear and
      // then be deleted - invalidates the module graph and the dev server
      // serves a blank page with no console error, which looks exactly like a
      // bug in whatever you changed last. That cost real debugging time.
      //
      // The rest is never part of the app: other copies of the repo in
      // .claude/worktrees (about 1,300 source files each), and what the website
      // and the service worker plugin write. Named from this folder and not as
      // '**/.claude/**', which would leave a dev server started inside one of
      // those copies deaf to its own source.
      ignored: [
        '**/scripts/**',
        ...['.claude', 'site/dist', 'site/.astro', 'dev-dist'].map(folder =>
          // As the watcher spells a path, on Windows too.
          fileURLToPath(new URL(`./${folder}/**`, import.meta.url)).replace(/\\/g, '/'),
        ),
      ],
    },
  },
  build: {
    // Explicit vendor chunks → stable filenames → better long-term caching
    rollupOptions: {
      output: {
        manualChunks: {
          /* react-router as well as -dom: from v7, react-router-dom is a thin
             re-export and the router itself lives in react-router. Naming only
             the -dom package would leave the real code to land in the entry
             chunk instead of this one. */
          'vendor-react': ['react', 'react-dom', 'react-router', 'react-router-dom'],
          'vendor-supabase': ['@supabase/supabase-js'],
          'vendor-dexie': ['dexie'],
          'vendor-dnd': ['@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities'],
        },
        /* The help centre's screenshots (features/help/lib/helpShots.ts) are the
           website's captures, and the design system's are its own gallery. Each
           is filed apart, so the precache below can leave them out by folder. */
        assetFileNames: info => {
          const from = [...(info.originalFileNames ?? [])].join(' ').replace(/\\/g, '/')
          if (from.includes('site/src/assets/screens/')) return 'assets/help/[name]-[hash][extname]'
          if (from.includes('src/assets/gallery/')) return 'assets/gallery/[name]-[hash][extname]'
          return 'assets/[name]-[hash][extname]'
        },
      },
    },
    // Modern target — smaller output, no legacy polyfills
    target: 'esnext',
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      /* A new version waits until the app asks it to take over
         (src/app/appUpdate.ts). This said 'autoUpdate' while doing just that:
         the plugin drops that half of autoUpdate, without a word, for any
         injectRegister but its own default. */
      registerType: 'prompt',
      /* The registration script, deferred: as a plain script at the end of <head>
         it held up the first paint. */
      injectRegister: 'script-defer',
      includeAssets: ['icons/icon-512.png', 'apple-touch-icon.png', 'favicon.png'],
      devOptions: { enabled: true },
      manifest: {
        name: 'Spendr',
        short_name: 'Spendr',
        description: 'Personal finance tracker — track spending, income, and more.',
        theme_color: '#0b0f14',
        background_color: '#0b0f14',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        /* Three entries, and the third is the point.
         *
         * `any` and `maskable` were the SAME file, which cannot be right for
         * both: a maskable icon is cropped to whatever shape the launcher
         * uses - circle, squircle, rounded square - and only the middle ~80%
         * survives. Declaring a full-bleed transparent icon as maskable gets
         * the logo's edges shaved and the gaps filled with whatever the
         * system picks. The maskable one is inset to 72% on white so any crop
         * lands on background. */
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache all static build output
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff,woff2}'],
        // …except the PDF renderer. It is ~1.4 MB — nearly half the precache —
        // and is already dynamically imported (see features/reports/lib/reportData.ts), so
        // precaching it forces every install to pay for a feature most sessions
        // never touch. The runtimeCaching rule below picks it up on first use.
        // …and except the flag set. 265 SVGs from country-flag-icons, of
        // which a given person sees maybe ten: precaching them would be
        // ~600KB every install pays for a list most never open. Same trade as
        // the PDF renderer above, same answer - the rule below catches them
        // on first use, and a flag nobody has seen yet is a grey disc with
        // the currency mark in it rather than a broken image.
        // …and except the Inter subsets nobody here reads. Latin and Latin
        // Extended are precached - the peso sign lives in the second, so every
        // screen needs both. Cyrillic, Greek and Vietnamese are only fetched if
        // a name uses them, and the rule below keeps them once they are. The
        // .woff copies are a fallback for browsers that cannot read woff2,
        // which is none that can install this app.
        globIgnores: [
          '**/react-pdf.browser-*.js',
          '**/flags/*.svg',
          // …and the yearly Wrapped's card ground, wanted once a year (runtimeCaching below).
          '**/wrapped/*.webp',
          '**/inter-cyrillic*',
          '**/inter-greek*',
          '**/inter-vietnamese*',
          '**/*.woff',
          // …and the help centre's screenshots: a few megabytes most people never open.
          '**/assets/help/**',
          // …and the design system's pictures of every screen, which only the developer opens.
          '**/assets/gallery/**',
          // …and the iPhone launch images: iOS reads them when the app is
          // added to the home screen, never from the service worker.
          '**/splash/**',
        ],
        /* The push and notification-click handlers. A separate file pulled
           into the generated worker, because generateSW writes the worker
           itself and has nowhere to put event listeners of our own. */
        importScripts: ['push-sw.js'],
        runtimeCaching: [
          {
            // PDF renderer chunk: fetched on the first monthly-report export,
            // then cached so later exports work offline. Filenames are
            // content-hashed, so CacheFirst can never serve a stale build.
            urlPattern: /\/assets\/react-pdf\.browser-[^/]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pdf-renderer',
              expiration: { maxEntries: 2 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Country flags: fetched as they are drawn, then kept. They never
            // change within a build, and a wrong-but-cached flag is the least
            // consequential staleness in the app.
            urlPattern: /\/flags\/[A-Z-]+\.svg$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'country-flags',
              expiration: { maxEntries: 80 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // The yearly Wrapped's card ground: fetched for the first card to share, then kept.
            urlPattern: /\/wrapped\/[^/]+\.webp$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'wrapped-pictures',
              expiration: { maxEntries: 4 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // The help centre's screenshots: fetched when an answer shows one, then kept.
            urlPattern: /\/assets\/help\/[^/]+\.webp$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'help-shots',
              expiration: { maxEntries: 40 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          /* No rule for Supabase, on purpose. There was one (NetworkFirst into
             a 'supabase-api' cache), and it kept a second copy of the whole
             cloud ledger - transactions, notes, debts with people's names - in
             Cache Storage, where Reset app and Sign out never reached, with no
             limit, a new entry for every incremental pull, and a stale answer
             handed to a pull that took over ten seconds. The offline copy is
             IndexedDB (Dexie); the cloud is asked live or not at all. The old
             cache is deleted on start (shared/lib/staleCaches.ts). */
          {
            /* The Inter subsets left out of the precache above. Served from
               this origin now rather than Google Fonts - see main.jsx - and
               content-hashed, so CacheFirst can never serve a stale one. */
            urlPattern: /\/assets\/inter-[^/]+\.woff2?$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'inter-subsets',
              expiration: { maxEntries: 20 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  /* The tests: vitest's own defaults, and not .claude/ - an agent's git
     worktree lives there with its own copy of src/ and its own node_modules,
     and running those copies here loads a second React and fails every
     component test in them. */
  test: {
    exclude: ['**/node_modules/**', '**/.git/**', '**/dist/**', '.claude/**'],
    /* One worker for each processor thread less one is the default: 13 on the
       computer this is written on, each a Node process with its own page and
       its own copy of the app. They ask for more memory than is free, the
       machine starts swapping, and files are reported as never having started.
       A third of the threads is 5 there. CI has a machine to itself and keeps
       the default. --maxWorkers and VITEST_MAX_WORKERS still win over this. */
    maxWorkers: process.env.CI ? undefined : '35%',
    /* The icon package is 1,180 files behind one index, and every test file
       that draws an icon opened all of them again. Bundled once into
       node_modules/.vite, it is one file to open. */
    deps: {
      optimizer: {
        ssr: { enabled: true, include: ['@untitledui/icons'] },
        client: { enabled: true, include: ['@untitledui/icons'] },
      },
    },
  },
})
