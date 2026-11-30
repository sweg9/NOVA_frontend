// demo/film: turns dist-artifact/index.html into one page for a Claude artifact. The artifact
// wraps the page in its own <html>/<head>/<body> and loads scripts and styles only inline, so the
// built JS and CSS, and the map model as numbers, are put into the page. Output:
// dist-artifact/nova.html, one file to publish, with no binary data in it.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const dir = resolve(import.meta.dirname, '../dist-artifact')
const html = readFileSync(resolve(dir, 'index.html'), 'utf8')
const js = [...html.matchAll(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/g)].map((m) => m[1])
const css = [...html.matchAll(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/g)].map((m) => m[1])
if (js.length !== 1) throw new Error(`expected one script, found ${js.length}`)
const read = (f) => readFileSync(resolve(dir, f), 'utf8')
// The browser ends an inline script at the first "</script"; the bundle must not contain one.
// An artifact serves no .glb files, and a public share accepts no model files at all, so the map
// team's model (boxes and floor zones) goes into the page as plain numbers and is rebuilt with
// three.js there (HomeMap3D, artifact build). The raw LiDAR shape (the "Scan" view) is left out.
function glbToNumbers(file) {
  const b = readFileSync(resolve(dir, file))
  const jsonLen = b.readUInt32LE(12)
  const gltf = JSON.parse(b.subarray(20, 20 + jsonLen).toString())
  const bin = b.subarray(20 + jsonLen + 8)
  const read = (i) => {
    const a = gltf.accessors[i]
    const v = gltf.bufferViews[a.bufferView]
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]
    const off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0)
    const out = []
    for (let k = 0; k < a.count * size; k++) {
      out.push(a.componentType === 5126 ? Math.round(bin.readFloatLE(off + k * 4) * 1e4) / 1e4
        : a.componentType === 5123 ? bin.readUInt16LE(off + k * 2) : bin.readUInt32LE(off + k * 4))
    }
    return out
  }
  const round = (xs) => xs?.map((x) => Math.round(x * 1e5) / 1e5)
  return gltf.scenes[gltf.scene ?? 0].nodes.flatMap((n) => {
    const node = gltf.nodes[n]
    if (node.mesh === undefined || node.children) throw new Error('the converter expects flat mesh nodes')
    return gltf.meshes[node.mesh].primitives.map((p) => {
      const m = gltf.materials[p.material] ?? {}
      const pbr = m.pbrMetallicRoughness ?? {}
      return {
        name: node.name,
        t: round(node.translation), r: round(node.rotation), s: round(node.scale),
        color: round(pbr.baseColorFactor ?? [1, 1, 1, 1]), metal: pbr.metallicFactor ?? 1, rough: pbr.roughnessFactor ?? 1, double: !!m.doubleSided,
        p: read(p.attributes.POSITION), n: p.attributes.NORMAL !== undefined ? read(p.attributes.NORMAL) : null, i: p.indices !== undefined ? read(p.indices) : null,
      }
    })
  })
}
const models = `window.__novaRoomMap = ${JSON.stringify(glbToNumbers('scan/room-map.glb'))}`
const script = read(js[0])
  .replace(/<\/script/gi, '<\\/script')
  // three.js probes AVIF support with a tiny embedded AVIF; a public share does not accept AVIF,
  // and the map uses no textures, so the probe just reports "not supported".
  .replace(/data:image\/avif;base64,[A-Za-z0-9+/=]+/g, '')
const style = css.map(read).join('\n').replace(/@import\s+(url\([^)]*\)|"[^"]*"|'[^']*')[^;]*;?/g, '') // only Google Fonts may load; system fonts instead
const page = `<title>NOVA Dashboard</title>
<style>${style}</style>
<div id="root"></div>
<script>${models}</script>
<script type="module">${script}</script>
`
writeFileSync(resolve(dir, 'nova.html'), page)
console.log(`nova.html: ${(page.length / 1024 / 1024).toFixed(2)} MB`)
