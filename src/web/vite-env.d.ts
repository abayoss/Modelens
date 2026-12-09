/// <reference types="vite/client" />

interface Window {
  __MODELENS_SCHEMA__?: import("../core").IRSchema;
  __MODELENS_LAYOUT__?: Record<string, { x: number; y: number }>;
}
