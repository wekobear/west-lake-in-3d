// Node 24, no npm install. The archive server exposes only guide/.
// Keep native ESM and the r160 import map. Type-check separately in src/.
import {stripTypeScriptTypes} from 'node:module'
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
console.log(modules.length+' local browser modules')
