// Vercel entry: serve the tsc build, not src/app.ts, which Vercel's own TS pass compiles as CommonJS.
export { default } from './dist/app.js';
