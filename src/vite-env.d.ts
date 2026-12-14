/// <reference types="vite/client" />

// Vite exposes build-time env vars on import.meta.env. Only VITE_-prefixed
// variables are inlined into the client bundle; server secrets never are.
interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_BASE44_APP_ID?: string;
  readonly VITE_BASE44_APP_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Web Speech API recognition is not in TypeScript's DOM lib (it is still
// vendor-prefixed in Chromium). Minimal structural types for the subset
// voice.js / QuestionRunner.jsx use — no `any` escape hatch.
interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: { readonly transcript: string; readonly confidence: number };
}

interface SpeechRecognitionEventLike extends Event {
  readonly results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionLike;
}

interface Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

// canvas-confetti ships no types and its CJS entry references `module`,
// which checkJs flags. Declare the subset lib/fun.js uses plus that one
// global so typecheck stays green without @types/node in the browser app.
declare const module: { exports: any };
declare module "canvas-confetti" {
  interface ConfettiOptions {
    particleCount?: number;
    spread?: number;
    startVelocity?: number;
    scalar?: number;
    ticks?: number;
    origin?: { x?: number; y?: number };
    disableForReducedMotion?: boolean;
    zIndex?: number;
  }
  const confetti: (options?: ConfettiOptions) => Promise<null> | null;
  export default confetti;
}

// Build id injected by vite.config.js (define) — compared against
// /version.json at runtime to evict stale bundles. See lib/appUpdate.js.
declare const __APP_VERSION__: string;
