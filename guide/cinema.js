/* 西湖入画 | Times are measured from the first frame of the 24 fps cut. */
const chapters = [
  { start: 0,    label: '断桥贴水', camera: '258', id: 'duan', hour: '清晨' },
  { start: 12,   label: '白堤柳影', id: 'duan', hour: '清晨', camera: '390', place: '白堤' },
  { start: 18,   label: '岸边系舟', id: 'duan', hour: '清晨', camera: '455', place: '系舟' },
  { start: 21,   label: '平湖秋月', camera: '560', id: 'ping', hour: '清晨' },
  { start: 27,   label: '三潭石塔', camera: '760', id: 'san',  hour: '午后' },
  { start: 35,   label: '三塔远眺', id: 'san',  hour: '午后', camera: '948' },
  { start: 43,   label: '映波桥影', camera: '1100', id: 'su',   hour: '斜阳' },
  { start: 49.5, label: '雷峰夕照', camera: '1330', id: 'lei',  hour: '傍晚' },
];
const stamp = t => '00:' + String(t).padStart(2, '0');
const base = new URL('./film/', import.meta.url);
const videoURL = new URL('lake.mp4', base).href;
const bridgeURL = revision => new URL('bridge-r' + revision + '.mp4', base).href;
const infoURL = new URL('info.json', base).href;

export function mountCinema(guide) {
  const opener = document.getElementById('btn-film');
  if (!opener || opener.getAttribute('aria-controls') === 'cinema') return;
  opener.setAttribute('aria-haspopup', 'dialog');
  opener.setAttribute('aria-controls', 'cinema');
  // Keep WebKit from constructing offscreen media controls for visitors
  // who never open the film. The first play stays inside the tap gesture.
  let open;
  opener.addEventListener('click', () => {
    open ??= createCinema(guide, opener);
    open();
  });
}

function createCinema(guide, opener) {
  const sheet = new URL('./cinema.css', import.meta.url);
  const version = new URL(import.meta.url).searchParams.get('v');
  if (version) sheet.searchParams.set('v', version);
  const css = sheet.href;
  if (!Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(s => s.href === css)) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = css;
    document.head.append(link);
  }
  const dialog = document.createElement('dialog');
  dialog.id = 'cinema';
  dialog.setAttribute('aria-labelledby', 'cin-title');
  dialog.innerHTML = `
    <div class="cin-head">
      <h2 id="cin-title">西湖入画</h2>
      <span class="cin-series">一日八镜</span>
      <button class="cin-compare" type="button" hidden title="保持当前时间，切换断桥复拍版本">切到 R60</button>
      <time datetime="PT1M">01:00</time>
      <button type="button" class="cin-cross" aria-label="关闭影片" title="关闭影片" autofocus>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3L17 17 M3 17L17 3"/></svg>
      </button>
    </div>
    <div class="cin-main">
      <div class="cin-view">
        <video preload="none" playsinline muted controls aria-label="西湖入画，60 秒三维漫游，无声"></video>
        <div class="cin-error" hidden role="alert">
          <p>影片暂时无法播放，仍可选景回到导览。</p>
          <button type="button">重新载入</button>
        </div>
      </div>
      <div class="cin-now">
        <p aria-live="polite"></p>
        <button type="button" class="cin-take" aria-pressed="false">断桥复拍 · 12 秒</button>
        <button type="button" class="cin-goto"><span></span><span aria-hidden="true"> ↗</span></button>
      </div>
      <nav aria-label="选择影片章节" class="cin-chapters">${chapters.map((ch, i) => `
        <button type="button" data-scene="${i}">
          <time datetime="PT${ch.start}S">${stamp(ch.start)}</time><span>${ch.label}</span>
        </button>`).join('')}
      </nav>
    </div>
    <p class="cin-note"><span class="cin-meta"></span><span class="cin-caption">低分辨率三维动画 · 景观为艺术拟合，非实拍</span></p>`;
  document.body.append(dialog);
  const find = sel => dialog.querySelector(sel);
  const video = find('video');
  const error = find('.cin-error');
  const buttons = Array.from(dialog.querySelectorAll('[data-scene]'));
  let current = -1;
  let take = false, edition = '', returnAt = 0;
  const takeSwitch = find('.cin-take');
  let revision = 61;
  const nextRevision = () => ({61:60,60:59,59:58,58:57,57:56,56:55,55:53,53:54,54:61})[revision];
  const compare = find('.cin-compare');
  const clock = find('.cin-head time');
  function updateEdition() {
    takeSwitch.textContent = take ? '返回 60 秒全片' : '断桥复拍 · 12 秒';
    takeSwitch.setAttribute('aria-pressed', String(take));
    find('.cin-series').hidden = take;
    compare.hidden = !take;
    compare.textContent = '切到 R' + (nextRevision());
    compare.setAttribute('aria-label', '正在看 R' + revision + '，' + compare.textContent + ' 的相同时刻');
    clock.textContent = take ? '00:12' : '01:00';
    clock.dateTime = take ? 'PT12S' : 'PT1M';
    find('.cin-meta').textContent = take ? 'R' + revision + ' · 640 × 360 · 每秒 24 张独立画面' : edition || 'R61';
    video.setAttribute('aria-label', take ? 'R' + revision + ' 断桥清晨复拍，12 秒，无声' : '西湖入画，60 秒三维漫游，无声');
  }
  let infoController;
  let pending = null;
  let frameCallback;
  let session = 0;

  function showChapter(index) {
    if (index === current) return;
    buttons[current]?.removeAttribute('aria-current');
    current = index;
    buttons[index].setAttribute('aria-current', 'true');
    const ch = chapters[index];
    find('.cin-now p').textContent = ch.hour + '　' + ch.label;
    const place = ch.place && guide.closeup && guide.mode !== 'flat' ? ch.place : guide.spotName(ch.id);
    find('.cin-goto span').textContent = '在地图看' + place;
  }

  function track(seconds) {
    if (!dialog.open || pending !== null || error.hidden === false) return;
    if (take) {showChapter(0);return;}
    let i = 0;
    while (i + 1 < chapters.length && seconds >= chapters[i+1].start) i++;
    showChapter(i);
  }

  function nextFrame(_now, metadata) {
    if (!dialog.open) return;
    track(metadata.mediaTime);
    frameCallback = video.requestVideoFrameCallback(nextFrame);
  }

  function launch(index, closeup = false, start = chapters[index].start, hold = false) {
    take = closeup;
    updateEdition();
    showChapter(index);
    pending = start;
    const url = take ? bridgeURL(revision) : videoURL;
    if (!error.hidden || video.getAttribute('src') !== url) {
      if (frameCallback != null) video.cancelVideoFrameCallback?.(frameCallback);
      error.hidden = true;
      video.src = url;
      if (video.requestVideoFrameCallback) frameCallback = video.requestVideoFrameCallback(nextFrame);
    }
    video.muted = true;
    if (video.readyState >= 1) {
      video.currentTime = pending;
      pending = null;
    }
    // Keep the play request inside the tap. Native controls remain available if autoplay is blocked.
    if (hold) {video.pause();video.preload = "auto";video.load();return;}
    const ticket = session;
    video.play().catch(e => {
      if (dialog.open && ticket === session && e.name !== 'AbortError' && e.name !== 'NotAllowedError') error.hidden = false;
    });
  }

  video.addEventListener('loadedmetadata', () => {
    if (!dialog.open || pending === null) return;
    video.currentTime = pending;
    pending = null;
  });
  video.addEventListener('error', () => {
    if (dialog.open && video.hasAttribute('src')) error.hidden = false;
  });
  video.addEventListener('timeupdate', () => {
    if (!video.requestVideoFrameCallback || video.paused) track(video.currentTime);
  });
  video.addEventListener('seeked', () => track(video.currentTime));
  buttons.forEach((button, i) => button.addEventListener('click', () => launch(i)));
  find('.cin-error button').addEventListener('click', () => launch(current, take));
  compare.addEventListener('click', () => {
    if (!take) return;
    const at = Math.min(12 - 1 / 24, pending ?? video.currentTime);
    const hold = video.paused && error.hidden;
    revision = nextRevision();
    launch(0, true, at, hold);
  });
  takeSwitch.addEventListener('click', () => {
    if (!take) {
      revision = 61;
      returnAt = video.ended ? 0 : pending ?? video.currentTime;
      launch(0, true);
    } else {
      let index=0;
      while (index+1 < chapters.length && chapters[index+1].start <= returnAt) index++;
      launch(index, false, returnAt);
    }
  });

  function release() {
    if (dialog.open || !video.hasAttribute('src')) return;
    video.pause();
    if (frameCallback != null) video.cancelVideoFrameCallback?.(frameCallback);
    frameCallback = undefined;
    pending = null;
    session++;
    infoController?.abort();
    // Free the decoder and revalidate the file and its edition together on next entry.
    video.removeAttribute('src');
    video.load();
    error.hidden = true;
    buttons[current]?.removeAttribute('aria-current');
    current = -1;
    opener.focus({preventScroll:true});
  }

  function close() {
    dialog.close();
    release();
  }

  dialog.addEventListener('close', release);
  find('.cin-cross').addEventListener('click', close);
  dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  });
  dialog.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.target === video || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const index = Math.max(0, Math.min(chapters.length - 1, current + (e.key === 'ArrowRight' ? 1 : -1)));
      e.preventDefault();
      buttons[index].focus();
      launch(index);
    }
  });
  find('.cin-goto').addEventListener('click', () => {
    const ch = chapters[current];
    close();
    guide.go(ch.id);
    if (ch.camera && guide.mode !== 'flat') guide.closeup?.(ch.camera);
  });

  return function open() {
    if (dialog.open) return;
    const spot = guide.spot;
    const lens = guide.mode === 'three' && guide.route == null ? guide.assets?.key : null;
    const shot = lens ? chapters.findIndex(ch => ch.id === spot && ch.camera === String(lens)) : -1;
    const index = shot >= 0 ? shot : Math.max(0, chapters.findIndex(ch => ch.id === spot));
    const ticket = ++session;
    dialog.showModal();
    dialog.scrollTop = 0;
    launch(index);

    infoController = new AbortController();
    fetch(infoURL, {cache:'no-cache', signal:infoController.signal}).then(r => {
      if (r.ok) return r.json();
    }).then(info => {
      if (!info || !dialog.open || ticket !== session) return;
      const {revision, width, height, uniqueFPS} = info;
      if ([width,height,uniqueFPS].every(v => Number.isFinite(v) && v > 0) && revision) {
        edition = revision + ' · ' + width + ' × ' + height + ' · 每秒 ' + uniqueFPS + ' 张独立画面';
        updateEdition();
      }
    }).catch(() => { /* Metadata is optional. Keep local playback available. */ });
  };
}
