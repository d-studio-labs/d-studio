// Strudel's own chatter: its startup banner, the browser-only speech warning, and the
// scheduler's start/stop notices. Loaded by cli.mjs before any command imports @strudel/core
// (its banner prints while that module loads). Everything else still prints.
const NOISE = /^(%c)?(🌀 @strudel\/core loaded|\[cyclist\] (start|stop)$|cannot use window: not in browser)/

for (const method of ['log', 'warn']) {
  const original = console[method].bind(console)
  console[method] = (...args) => (typeof args[0] === 'string' && NOISE.test(args[0]) ? undefined : original(...args))
}
