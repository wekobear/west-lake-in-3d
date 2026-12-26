// Node 24, no npm install. The archive server exposes only guide/.
// Keep native ESM and the r160 import map. Type-check separately in src/.
import {stripTypeScriptTypes} from 'node:module'
import {createHash} from 'node:crypto'
import {mkdir, readFile, writeFile, readdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {dirname, join} from 'node:path'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const modules = ['content/xihuScenicData.ts']
for (const dir of ['services/xihuApi','visuals/atmosphere','ui/songCinema']) {
  for (const file of await readdir('src/'+dir)) {
    if (/\.(js|ts|css)$/.test(file) && file !== 'types.ts') modules.push(join(dir,file))
  }
}
for (const file of modules) {
  const dest = join('guide/modules',file.replace(/\.ts$/,'.js'))
  let body = await readFile('src/'+file,'utf8')
  if (file.endsWith('.ts')) {
    body = stripTypeScriptTypes(body, {mode:'transform'})
      .replace(/(from\s+['"][.][^'"]*)\.ts(['"])/g,'$1.js$2')
  }
  const output = '/* Generated from src/'+file+' by scripts/build_guide.mjs */\n'+body.trimEnd()+'\n'
  if (process.argv.includes('--check')) {
    if (output !== await readFile(dest,'utf8')) throw Error('Out of date: '+dest)
  } else {
    await mkdir(dirname(dest),{recursive:true})
    await writeFile(dest,output)
  }
}
// A query on app.js is not inherited by its relative imports. Generate one
// revision for the entire graph, including lazy imports and shadow styles.
const assets = (await readdir('guide', {recursive:true}))
  .filter(path => /\.(js|css)$/.test(path)).sort()
const hash = createHash('sha256')
for (const path of assets) hash.update(path).update(await readFile('guide/'+path))
const revision = hash.digest('hex').slice(0,12)
const versioned = path => path+'?v='+revision
const imports = {three:versioned('./vendor/three.module.js')}
for (const asset of assets) {
  if (asset.endsWith('.js')) imports['./'+asset] = versioned('./'+asset)
}
const index = await readFile('guide/index.html','utf8')
const html = index
  .replace(/<script type="importmap">[\s\S]*?<\/script>/,
    '<script type="importmap">\n'+JSON.stringify({imports},null,2)+'\n</script>')
  .replace(/((?:href|src)=")(\.\/[^"?]+\.(?:css|js))(?:\?v=[^"]*)?"/g,
    (_, prefix, path) => prefix+versioned(path)+'"')
if (process.argv.includes('--check')) {
  if (index !== html) throw Error('Out of date: guide/index.html. Run node scripts/build_guide.mjs')
} else if (index !== html) {
  await writeFile('guide/index.html',html)
}
console.log(modules.length+' local browser modules, revision '+revision)
