// demo/film: turns dist-artifact/index.html into one page for a Claude artifact. The artifact
// wraps the page in its own <html>/<head>/<body> and loads scripts and styles only inline, so the
// built JS and CSS, and the scan models as data: URLs, are put into the page. Output:
// dist-artifact/nova.html, one file to publish.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const dir = resolve(import.meta.dirname, '../dist-artifact')
const html = readFileSync(resolve(dir, 'index.html'), 'utf8')
const js = [...html.matchAll(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/g)].map((m) => m[1])
const css = [...html.matchAll(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/g)].map((m) => m[1])
if (js.length !== 1) throw new Error(`expected one script, found ${js.length}`)
const read = (f) => readFileSync(resolve(dir, f), 'utf8')
// The browser ends an inline script at the first "</script"; the bundle must not contain one.
// An artifact serves no .glb files, so the scan models go into the page (base64) and become short
// blob: URLs when it starts; a long data: URL would trip the in-page mock's URL matching.
const b64 = (f) => readFileSync(resolve(dir, f)).toString('base64')
const models = `window.__novaGlb = (() => {
  const make = (s) => URL.createObjectURL(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type: 'model/gltf-binary' }))
  return { room: make('${b64('scan/room-map.glb')}'), shape: make('${b64('scan/home-shape.glb')}') }
})()`
const script = read(js[0])
  .replaceAll('`./scan/room-map.glb`', 'window.__novaGlb.room')
  .replaceAll('`./scan/home-shape.glb`', 'window.__novaGlb.shape')
  .replace(/<\/script/gi, '<\\/script')
if (script.includes('./scan/')) throw new Error('a scan URL was not replaced')
const style = css.map(read).join('\n').replace(/@import\s+(url\([^)]*\)|"[^"]*"|'[^']*')[^;]*;?/g, '') // only Google Fonts may load; system fonts instead
const page = `<title>NOVA Dashboard</title>
<style>${style}</style>
<div id="root"></div>
<script>${models}</script>
<script type="module">${script}</script>
`
writeFileSync(resolve(dir, 'nova.html'), page)
console.log(`nova.html: ${(page.length / 1024 / 1024).toFixed(2)} MB`)
