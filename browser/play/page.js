// Gets the game files, starts the game, keeps the saves, and looks after invite links.
const $ = id => document.getElementById(id), NAMES = {Deluxe: 'Peggle Deluxe', Nights: 'Peggle Nights', Extreme: 'Peggle Extreme'}
const query = new URLSearchParams(location.search), codeText = location.pathname.match(/^\/([a-z0-9]{5})\/?$/i)
const code = codeText ? codeText[1].toUpperCase() : ''
let game = Object.keys(NAMES).find(k => k.toLowerCase() === (query.get('game') || '').toLowerCase()), M

function say(text, part) {
  $('text').textContent = text
  $('bar').hidden = part === undefined
  if (part !== undefined) $('bar').firstChild.style.width = part * 100 + '%'
}
function fail(text) { $('panel').hidden = false; $('bar').hidden = true; $('note').textContent = text }

// ---- the player's own game files, kept in this browser
const store = new Promise((ok, no) => {
  const q = indexedDB.open('peggle-game-files', 1)
  q.onupgradeneeded = () => q.result.createObjectStore('games')
  q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error)
})
async function kept(key, value) {
  const db = await store, t = db.transaction('games', value ? 'readwrite' : 'readonly'), s = t.objectStore('games')
  const q = value ? s.put(value, key) : s.get(key)
  return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error || q.error) })
}

async function download(key, list) {
  const total = Object.values(list).reduce((a, b) => a + b, 0), out = {}
  let got = 0
  for (const name of Object.keys(list)) {
    const r = await fetch('/gamefiles/' + key + '/' + name.split('/').map(encodeURIComponent).join('/'))
    if (!r.ok) throw Error(NAMES[key] + ': ' + name + ' could not be read')
    const parts = [], reader = r.body.getReader()
    for (;;) {
      const {done, value} = await reader.read()
      if (done) break
      parts.push(value); got += value.length
      say('Loading ' + NAMES[key] + '…', got / total)
    }
    out[name] = new Uint8Array(await new Blob(parts).arrayBuffer())
  }
  return out
}

// Which game is a main.pak? Its list of files says so. Every byte is stored XOR 0xF7.
async function whichGame(file) {
  const d = new Uint8Array(await file.slice(0, 400000).arrayBuffer()).map(b => b ^ 0xF7), v = new DataView(d.buffer)
  if (d.length < 8 || v.getUint32(0, true) !== 0xBAC04AC0) return null
  const names = new Set, text = new TextDecoder('latin1')
  for (let p = 8; p < d.length && !(d[p] & 0x80);) {
    const n = d[p + 1]
    names.add(text.decode(d.subarray(p + 2, p + 2 + n)).toLowerCase().replaceAll('\\', '/'))
    p += n + 14
  }
  const has = s => [...names].some(n => n.endsWith(s))
  return has('levels/bjorn1.dat') ? 'Nights' : has('levels/headcrab.dat') ? 'Extreme' : has('levels/paperclips.dat') ? 'Deluxe' : null
}

async function takeFiles(list) {
  const found = {}
  $('note').textContent = ''
  for (const f of list) {
    if (f.name.toLowerCase() !== 'main.pak') continue
    const folder = (f.webkitRelativePath || '').slice(0, -8)
    const key = await whichGame(f)
    if (!key) continue
    const own = {'main.pak': f}
    for (const g of list) {
      const path = g.webkitRelativePath || '', rest = path.startsWith(folder) ? path.slice(folder.length) : ''
      if (/^(music|levelpacks)\/[^/]+\.(mo3|ogg|pak)$/i.test(rest)) own[rest] = g
      else if (!path && g !== f) own[(/\.pak$/i.test(g.name) ? 'levelpacks/' : 'music/') + g.name] = g
    }
    found[key] = own
  }
  if (!Object.keys(found).length) return fail('There is no Peggle main.pak in there. Choose the folder the game is installed in, usually\nC:\\Program Files (x86)\\Steam\\steamapps\\common\\' + NAMES[game || 'Nights'])
  say('Keeping a copy in this browser…')
  for (const [key, own] of Object.entries(found)) {
    const bytes = {}
    for (const [n, f] of Object.entries(own)) bytes[n] = new Uint8Array(await f.arrayBuffer())
    try { await kept(key, bytes) } catch (e) { console.warn('not kept', e) }
    mine[key] = bytes
  }
  navigator.storage?.persist?.()
  begin()
}
const mine = {}

// ---- start
async function begin() {
  try {
    if (code) {
      const room = await (await fetch('/room/' + code)).json()
      if (!room.open) return fail('Room ' + code + ' has closed. Ask your friend for a new link.')
      game = room.game || game
    }
    game ||= 'Nights'
    $('title').textContent = NAMES[game]; document.title = NAMES[game] + (code ? ' • room ' + code : '')
    const here = await (await fetch('/gamefiles')).json(), sets = {}
    // Deluxe and Nights can switch to each other from their menus, so both are put in place when both are there.
    const wanted = game === 'Extreme' ? ['Extreme'] : [game, game === 'Nights' ? 'Deluxe' : 'Nights']
    for (const key of wanted) {
      const own = here.games[key] ? await download(key, here.games[key]) : mine[key] || await kept(key).catch(() => null)
      if (own) sets[key] = own
    }
    if (!sets[game]) {
      say((code ? 'Your friend is waiting in room ' + code + '. ' : '') + 'To play, choose your own copy of ' + NAMES[game] + '. On Steam that is the folder named “' + NAMES[game] + '” in steamapps\\common.')
      $('pick').hidden = false
      return
    }
    $('pick').hidden = true
    say('Starting…')
    await run(sets)
  } catch (e) { console.error(e); fail('The game could not start: ' + (e.message || e)) }
}

// ---- sound: queued a little ahead on the browser's own audio clock
const sound = (() => {
  const RATE = 44100, ctx = new AudioContext({sampleRate: RATE, latencyHint: 'interactive'}), queued = new Set
  let from = 0, count = 0, was = false, gap = true, ahead = .07
  const now = () => was ? ctx.currentTime : performance.now() / 1000, end = () => from + count / RATE
  const restart = delay => { from = now() + delay; count = 0; gap = true }
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, () => { if (ctx.state !== 'running') ctx.resume() }, true)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !was) return
    for (const s of queued) if (s.at > ctx.currentTime + .08) s.stop()
    if (end() > ctx.currentTime + .1) restart(.1)
  })
  return {
    ctx, late: 0,
    wants() {
      const running = ctx.state === 'running'
      if (running !== was) { was = running; restart(.02) }
      if (end() < now()) {
        if (was) { sound.late++; ahead = Math.min(.2, ahead * 1.25) }
        restart(.01)
      }
      return end() < now() + (document.hidden ? 1.5 : ahead)
    },
    play(data, n) {
      const at = end()
      count += n
      if (!was) return
      const b = ctx.createBuffer(2, n, RATE), l = b.getChannelData(0), r = b.getChannelData(1), s = ctx.createBufferSource()
      for (let i = 0; i < n; i++) { const k = gap && i < 256 ? i / 256 : 1; l[i] = data[i * 2] * k; r[i] = data[i * 2 + 1] * k }
      gap = false
      s.buffer = b; s.at = at; s.connect(ctx.destination); s.onended = () => queued.delete(s); queued.add(s); s.start(at)
    },
  }
})()

async function run(sets) {
  const canvas = $('canvas')
  M = await createPeggle({
    canvas, locateFile: f => '/play/' + f,
    print: t => console.log(t), printErr: t => console.warn(t),
    ppGame: game, ppLobby: 'wss://' + location.host + '/lobby',
    ppRoomLink: c => location.origin + '/' + c,
    ppFullscreen(on) {
      if (on === !!document.fullscreenElement) return
      if (!on) return document.exitFullscreen()
      // The whole page, so that the invite bar and file windows still show. Escape stays the game's own pause key where the browser allows it.
      document.documentElement.requestFullscreen({navigationUI: 'hide'}).then(() => navigator.keyboard?.lock?.(['Escape'])).catch(e => console.warn('full screen refused', e))
    },
    ppSoundWants: sound.wants, ppSound: sound.play,
    ppLeave: () => M.FS.syncfs(false, () => { location.href = '/' }),
    ppShowRoom: showRoom, ppCopy: copy, ppChoose: choose, ppDownload: path => give(path), ppFolder: openFolder,
    ppChooseGames() { if (confirm('Go back to the game list to open or add another Peggle game?')) location.href = '/' },
    ppTextBox: textBox,
    onAbort: why => fail('The game stopped: ' + why + '\nReload the page to carry on from your last save.'),
  })
  const FS = M.FS
  FS.mkdirTree('/libsdl'); FS.mount(M.IDBFS, {}, '/libsdl')
  await new Promise(ok => FS.syncfs(true, e => { if (e) console.warn('saves could not be read', e); ok() }))
  for (const [key, files] of Object.entries(sets))
    for (const [name, bytes] of Object.entries(files)) {
      const path = '/games/' + key + '/' + name
      FS.mkdirTree(path.slice(0, path.lastIndexOf('/')))
      FS.writeFile(path, bytes, {canOwn: true})
    }
  let saving = false, again = false
  const save = () => {
    if (saving) { again = true; return }
    saving = true
    FS.syncfs(false, e => { saving = false; if (e) console.warn('not saved', e); if (again) { again = false; save() } })
  }
  M.ppSave = save
  setInterval(save, 4000)
  addEventListener('visibilitychange', () => { if (document.hidden) save() }); addEventListener('pagehide', save)
  const args = ['--game', game.toLowerCase()]
  if (code) args.push(location.origin + '/' + code)
  M.callMain(args)  // comes back at the first picture
  $('panel').hidden = true
  canvas.focus()
}

// ---- invites
async function copy(text) {
  let ok = false
  try { await navigator.clipboard.writeText(text); ok = true } catch {
    const t = Object.assign(document.createElement('textarea'), {value: text}); document.body.append(t); t.select()
    try { ok = document.execCommand('copy') } catch {} t.remove(); $('canvas').focus()
  }
  $('copy').textContent = ok ? 'Copied' : 'Select it'
  setTimeout(() => { $('copy').textContent = 'Copy' }, 2000)
}
function showRoom(c) {
  $('room').hidden = !c
  if (c) $('link').textContent = location.origin + '/' + c
  history.replaceState(null, '', c ? '/' + c : '/play.html?game=' + game)
}
$('copy').onclick = () => copy($('link').textContent)
$('folder').onchange = e => takeFiles([...e.target.files]); $('files').onchange = e => takeFiles([...e.target.files])

// ---- files the game asks for, and the folders it would open in Explorer
function ask(accept, folder, many) {
  return new Promise(ok => {
    const i = Object.assign(document.createElement('input'), {type: 'file', accept, multiple: many || folder, webkitdirectory: folder})
    i.onchange = () => ok([...i.files]); i.oncancel = () => ok([])
    document.body.append(i); i.click(); setTimeout(() => i.remove(), 0)
  })
}
async function put(dir, files) {
  for (const f of files) {
    const path = dir + '/' + (f.webkitRelativePath || f.name)
    M.FS.mkdirTree(path.slice(0, path.lastIndexOf('/')))
    M.FS.writeFile(path, new Uint8Array(await f.arrayBuffer()))
  }
}
let picks = 0
async function choose(accept, folder) {
  const files = await ask(accept, folder, false), dir = '/picked/' + ++picks
  if (files.length) await put(dir, files)
  M.ppChosen = !files.length ? '' : folder ? dir + '/' + files[0].webkitRelativePath.split('/')[0] : dir + '/' + files[0].name
  $('canvas').focus()
}
function give(path) {
  const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob([M.FS.readFile(path)])), download: path.split('/').pop()})
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
function openFolder(dir, title, accept) {
  M.FS.mkdirTree(dir)
  const isDir = p => M.FS.isDir(M.FS.stat(p).mode), box = $('dir'), list = $('dirList')
  const wipe = p => { if (isDir(p)) { for (const n of M.FS.readdir(p)) if (n !== '.' && n !== '..') wipe(p + '/' + n); M.FS.rmdir(p) } else M.FS.unlink(p) }
  const show = () => {
    const names = M.FS.readdir(dir).filter(n => n[0] !== '.')
    list.replaceChildren(...names.map(n => {
      const row = document.createElement('li'), name = Object.assign(document.createElement('span'), {textContent: n})
      const button = (text, fn) => Object.assign(document.createElement('button'), {textContent: text, className: 'plain', onclick: fn})
      row.append(name)
      if (!isDir(dir + '/' + n)) row.append(button('Download', () => give(dir + '/' + n)))
      row.append(button('Delete', () => { if (confirm('Delete ' + n + '?')) { wipe(dir + '/' + n); show() } }))
      return row
    }))
    if (!names.length) list.append(Object.assign(document.createElement('li'), {textContent: 'Nothing here yet.'}))
  }
  $('dirTitle').textContent = title
  $('dirAdd').onclick = async () => { await put(dir, await ask(accept, false, true)); show() }
  box.onclose = () => { M.ppFolderClosed = true; $('canvas').focus() }
  show(); box.showModal()
}
$('dirClose').onclick = () => $('dir').close()

// ---- phones: drag to aim, the arrows nudge the aim, FIRE shoots, tap to click
const canvas = $('canvas')
const mouse = (type, t, buttons) => canvas.dispatchEvent(new MouseEvent(type, {bubbles: true, cancelable: true, view: window, clientX: t.clientX, clientY: t.clientY, screenX: t.screenX, screenY: t.screenY, button: 0, buttons, detail: 1}))
let start = null, last = null
for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) canvas.addEventListener(type, e => {
  e.preventDefault(); e.stopImmediatePropagation()
  const t = e.changedTouches[0]
  $('touch').hidden = false
  if (type === 'touchstart') start = {x: t.clientX, y: t.clientY, at: performance.now(), moved: false}
  if (start && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) start.moved = true
  // a finger rolls a little as it lifts: that must not move an aim already lined up
  if (type !== 'touchend' && type !== 'touchcancel' || !start?.moved) mouse('mousemove', last = {clientX: t.clientX, clientY: t.clientY, screenX: t.screenX, screenY: t.screenY}, 0)
  if (type === 'touchend' && start && !start.moved && performance.now() - start.at < 350) { mouse('mousedown', t, 1); setTimeout(() => mouse('mouseup', t, 0), 60) }
}, {passive: false, capture: true})
function hold(id, down, up) {
  const b = $(id); let on = false
  b.onpointerdown = e => { e.preventDefault(); if (on) return; on = true; b.setPointerCapture(e.pointerId); b.classList.add('on'); navigator.vibrate?.(12); down() }
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { if (!on) return; on = false; b.classList.remove('on'); up() }
  b.oncontextmenu = e => e.preventDefault()
}
// FIRE clicks where the aim already is, so the launcher does not move. Beside the board are the game's own Menu and
// Replay buttons: a finger that ended up there is taken as aiming from the edge of the board
hold('fire', () => {
  const box = canvas.getBoundingClientRect(), k = Math.min(box.width / 800, box.height / 600), mid = box.left + box.width / 2, top = box.top + (box.height - 600 * k) / 2
  const at = last || {clientX: mid, clientY: top + 330 * k}
  const x = Math.min(mid + 318 * k, Math.max(mid - 318 * k, at.clientX)), y = Math.min(top + 590 * k, Math.max(top + 60 * k, at.clientY))
  mouse('mousedown', last = {clientX: x, clientY: y, screenX: x, screenY: y}, 1)
}, () => mouse('mouseup', last, 0))
// The mouse wheel is the game's fine aim, a tenth of a degree a notch, too little to see. A tap turns the launcher two
// degrees, and holding swings it: 25 degrees a second, rising to 75. Goes by the clock, so a slow phone turns as far
for (const [id, way] of [['left', 1], ['right', -1]]) {
  let t = 0
  const turn = n => canvas.dispatchEvent(new WheelEvent('wheel', {bubbles: true, cancelable: true, view: window, deltaY: way * n * 100, deltaMode: 0}))
  hold(id, () => {
    turn(20)
    let from = 0, then = 0, owed = 0
    const swing = now => {
      from ||= now; const speed = Math.min(750, 250 + (now - from) * .5)
      owed += then ? speed * Math.min(100, now - then) / 1000 : 0; then = now
      if (owed >= 1) { turn(Math.floor(owed)); owed %= 1 }
      t = requestAnimationFrame(swing)
    }
    t = setTimeout(() => { t = requestAnimationFrame(swing) }, 200)
  }, () => { clearTimeout(t); cancelAnimationFrame(t) })
}
if (matchMedia('(pointer:coarse)').matches) $('filesLabel').hidden = false; else $('filesLabel').hidden = true

// ---- a phone's keyboard only comes up for a text box of the page, so an unseen one lies over the game's own
const type = $('type')
let touched = matchMedia('(pointer:coarse)').matches, typed = null, place = null, raised = 0
addEventListener('touchstart', () => { touched = true }, {capture: true, passive: true})
function lay() {
  if (!place) return
  const [x, y, w, h] = place, wide = innerWidth, high = canvas.offsetHeight, view = window.visualViewport
  // a finger needs some room: grow the box upwards, where there are no buttons
  const tall = Math.max(h * high, 48), top = y * high + h * high - tall
  Object.assign(type.style, {left: x * wide + 'px', top: top + 'px', width: w * wide + 'px', height: tall + 'px'})
  // when the keyboard still covers the box, lift the picture
  const over = view && document.activeElement === type ? Math.max(0, top + tall + 12 - (view.offsetTop + view.height)) : 0
  if (over !== raised) { raised = over; canvas.style.transform = type.style.transform = over ? 'translateY(' + -over + 'px)' : '' }
}
function textBox(x, y, w, h, text, most) {   // the game calls this for every picture while it shows a text box
  if (x === undefined || !touched) {
    if (!type.hidden) { type.blur(); type.hidden = true; place = [0, 0, 0, 0]; lay(); place = typed = null; canvas.focus() }
    return null
  }
  place = [x, y, w, h]
  if (type.hidden) {
    type.hidden = false; type.value = text; type.maxLength = most; typed = null
    lay(); type.focus({preventScroll: true})
  }
  lay()
  if (typed !== null) { const t = typed; typed = null; if (t !== text) return t }
  else if (type.value.toLowerCase() !== text.toLowerCase()) type.value = text   // a letter the game has no room for
  return null
}
type.oninput = () => { typed = type.value }
for (const kind of ['keydown', 'keypress', 'keyup']) type.addEventListener(kind, e => {
  e.stopPropagation()   // or the game would type every letter twice
  if (kind !== 'keydown' || e.isComposing && e.key !== 'Enter' || e.key !== 'Enter' && e.key !== 'Escape') return
  e.preventDefault()
  const pass = kind => window.dispatchEvent(new KeyboardEvent(kind, {key: e.key, code: e.key, keyCode: e.key === 'Enter' ? 13 : 27, which: e.key === 'Enter' ? 13 : 27, bubbles: true}))
  setTimeout(() => { pass('keydown'); setTimeout(() => pass('keyup'), 60) }, 60)   // after the game has taken the last letter
})
for (const kind of ['resize', 'scroll']) window.visualViewport?.addEventListener(kind, lay)
begin()
