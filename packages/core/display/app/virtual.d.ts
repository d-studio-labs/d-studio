/// <reference types="vite/client" />

// engine/vite-plugin.js's virtual module: the project's tracks/, by name
declare module 'virtual:d-studio-tracks' {
  export const TRACKS: Record<string, () => Promise<Record<string, any>>>
}

// Strudel ships no types
declare module '@strudel/core'
declare module '@strudel/mini'
