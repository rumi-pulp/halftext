import { appendFileSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), cssNotices()],
  build: {
    // Ships the licenses of every package bundled into the app, next to the app's files.
    license: { fileName: 'THIRD_PARTY_NOTICES.md' },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
})

/**
 * Vite's license file only covers bundled JavaScript. These packages ship through
 * src/index.css instead (styles and the Geist font files), so their licenses are
 * appended to the same file after each build.
 */
function cssNotices(): Plugin {
  const packages = ['tailwindcss', 'tw-animate-css', 'shadcn', '@fontsource-variable/geist']
  let outDir = 'dist'
  return {
    name: 'halftext:css-notices',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    writeBundle() {
      const parts = packages.map((name) => {
        const dir = path.resolve(import.meta.dirname, 'node_modules', name)
        const pkg = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'))
        const file = readdirSync(dir).find((f) => /^licen[cs]e(\.(md|txt))?$/i.test(f))
        const text = file ? readFileSync(path.join(dir, file), 'utf8').trim() : 'See ' + (pkg.homepage ?? name)
        return `## ${name} - ${pkg.version} (${pkg.license})\n\n` + '```text\n' + text + '\n```\n'
      })
      appendFileSync(
        path.join(outDir, 'THIRD_PARTY_NOTICES.md'),
        '\n# Styles and fonts\n\nShipped through the app\'s stylesheet.\n\n' + parts.join('\n')
      )
    },
  }
}
