import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
const base = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = name => readFileSync(resolve(base, name))
const assets = JSON.parse(read('recovered-runtime/assets.json').toString('utf8'))
let html = read('recovered-runtime/exact-template.html').toString('utf8')
for (const [name, length, hash] of assets) {
    const bytes = read('output/' + name.replaceAll('\\','/'))
    if (bytes.length !== length || createHash('sha256').update(bytes).digest('hex') !== hash) {
        throw new Error('Asset changed: ' + name)
    }
    const token = '__MJU_ASSET_' + name.replaceAll('\\','/') + '__'
    if (!html.includes(token)) throw new Error('Missing token: ' + token)
    html = html.replace(token, () => gzipSync(bytes, {level:7}).toString('base64'))
}
html = html.replace('__MJU_GAME_BUNDLE__', () => read('recovered-runtime/game.bundle.js').toString('utf8'))
const out = resolve(base, 'dist/MJU-Life-restored-build.html')
writeFileSync(out, html, 'utf8')
const hash = createHash('sha256').update(readFileSync(out)).digest('hex')
const expected = read('recovered-runtime/original.sha256').toString('utf8').trim()
console.log('SHA256', hash, 'identical', hash === expected)
if(hash!==expected)process.exitCode=1