import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = path.dirname(fileURLToPath(import.meta.url))

await build({
  absWorkingDir: root,
  entryPoints: ['renderer/glass-entry.tsx'],
  outfile: 'renderer/glass-bundle.js',
  bundle: true,
  format: 'iife',
  target: 'chrome130',
  jsx: 'automatic',
  alias: { '@': root },
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
  logLevel: 'info',
})
