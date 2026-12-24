/// <reference types="vite/client" />
declare module '*.css';
declare module '*.png?mask' { const runs: string; export default runs; }
declare module '*.svg?raw' { const src: string; export default src; }
