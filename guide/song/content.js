import { XIHU_TEN_SCENES, XIHU_LANDMARKS, XIHU_POEMS, XIHU_CAMERAS,
  XIHU_CLASSIC_ROUTES, XIHU_GUIDE_ROUTES } from '../modules/content/xihuScenicData.js'
import { scenes } from '../modules/ui/songCinema/index.js'

export const landmarks = XIHU_LANDMARKS, poems = XIHU_POEMS, cameras = XIHU_CAMERAS
export const routes = [...XIHU_CLASSIC_ROUTES, ...XIHU_GUIDE_ROUTES]
export const landmark = id => landmarks.find(p => p.id === id)
export const chapters = scenes.map(({id,name}) => {
  const scene = XIHU_TEN_SCENES.find(s => s.name === name)
  const place = landmark(scene.landmarkId)
  const poem = poems.find(p => p.id === place.poemIds[0])
  return { id, name, place, poem, verse: poem.lines.slice(0,2), essence: scene.essence }
})
export const chapterFor = target => chapters.find(c => c.place.id === target)
