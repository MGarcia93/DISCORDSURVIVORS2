// Asset module declarations for the root TypeScript project (src + tests).
// The web project gets the same declarations from `vite/client` via web/env.d.ts.
declare module '*.svg' {
  const src: string;
  export default src;
}

declare module '*.png' {
  const src: string;
  export default src;
}
