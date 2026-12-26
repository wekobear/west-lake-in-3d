import {chapters, cameras, landmarks, poems, routes} from './content.js'

// Keep the panorama uncluttered. Use a native dialog so the world is inert
// while reading, with a single place to restore focus on dismiss.
export function openBook(world) {
  const dialog = document.createElement('dialog')
  dialog.id = 'anthology'
  dialog.setAttribute('aria-label','湖山志')
  dialog.innerHTML = `
    <header><h2>湖山志</h2><a href="roam.html">步行 · 飞天</a><button aria-label="关闭湖山志">×</button></header>
    <div class="choices"><select aria-label="卷册"></select><select aria-label="篇目"></select></div>
    <article></article>
    <footer><button id="take">依此取景</button><button id="inspect">模型图鉴</button>
      <a href="?classic=1">五景原导览</a></footer>
    <small>岸线与游线 © OpenStreetMap contributors · 地形 Copernicus DEM</small>`
  const [category, item] = dialog.querySelectorAll('select')
  const text = dialog.querySelector('article')
  const take = dialog.querySelector('#take')
  const volumes = [
    ['十景',chapters,c=>[c.name,c.place.intro,c.place.feature,c.poem.author+'《'+c.poem.title+'》',c.poem.lines.join('，')],c=>world.ui.selectScene(c.id)],
    ['诗文',poems,p=>[p.title,p.dynasty+' · '+p.author,p.lines.join('，'),p.gloss]],
    ['机位',cameras,c=>[c.label,c.note,'焦角 '+c.fovDeg+'° · 依本地地形调整视线'],c=>world.frame(c)],
    ['地标',landmarks,l=>[l.name,l.intro,l.feature,l.proof.note]],
    ['游线',routes,r=>[r.name,r.nodes.map(n=>n.name).join(' → '),r.note]]
  ]
  const name = p=>p.name ?? p.label ?? p.title+' · '+p.author
  volumes.forEach(([label,rows],i)=>category.add(new Option(label+' · '+rows.length,i)))
  function read(event) {
    // Move focus before a change of volume can hide the current action.
    event?.currentTarget.focus({preventScroll:true})
    const [,rows,lines,action]=volumes[category.selectedIndex]
    const entry=rows[item.selectedIndex]
    text.replaceChildren(...lines(entry).filter(Boolean).map((line,i)=>{
      const p=document.createElement(i?'p':'h3')
      p.textContent=line
      return p
    }))
    text.scrollTop=0
    take.hidden=!action
    take.onclick=()=>{dialog.close();action(entry)}
  }
  category.onchange=event=>{
    const rows=volumes[category.selectedIndex][1]
    item.replaceChildren(...rows.map((entry,i)=>new Option(name(entry),i)))
    read(event)
  }
  item.onchange=read
  dialog.querySelector('header button').onclick=()=>dialog.close()
  dialog.querySelector('#inspect').onclick=()=>{
    dialog.close()
    document.querySelector('#catalog').click()
  }
  dialog.onclose=()=>dialog.remove()
  document.body.append(dialog)
  category.onchange()
  if (world.current) { item.selectedIndex=chapters.indexOf(world.current); read() }
  dialog.showModal()
}
