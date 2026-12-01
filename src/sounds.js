import { createGameAudio } from './game/audio.js'
import { MAX_HOLD_MS, guideFor, nextPlatform, planChestLaunch, planJump, startPlatform } from './game/course.js'

const target = nextPlatform(startPlatform)
const guide = guideFor(startPlatform, target)
const power = guide[0] - 0.05 // Land on the first tile, just outside its perfect window.
const hold = MAX_HOLD_MS * power
const flight = planJump(startPlatform, startPlatform, target, power).duration
const landingTail = 115
const total = hold + flight + landingTail
const chest = nextPlatform(nextPlatform(target))
const assistedFlight = planChestLaunch(chest, nextPlatform(chest)).duration
const audio = createGameAudio({ muted: false, withMusic: false, onChange() {} })

const tracks = [
  ['charge', '蓄力滑音'],
  ['lift', '离台上扬音'],
  ['wind', '空中风声'],
  ['normal', '普通落地'],
]
const variants = [
  ['assist', '弹射箱追加音'],
  ['perfect', '圆心落地'],
  ['miss', '踩空后触地'],
]
const combo = document.querySelector('#play')
const status = document.querySelector('#status')
const cursor = document.querySelector('#cursor')
const timeline = document.querySelector('.timeline')
const choices = new Map()
const buttons = new Map()
const labels = new Map([...tracks, ...variants])
let active = null
let generation = 0
let timers = []
let frame = 0

function stop(message = '准备试听') {
  generation++
  timers.forEach(clearTimeout)
  timers = []
  cancelAnimationFrame(frame)
  cursor.hidden = true
  audio.clear()
  if (buttons.has(active)) {
    const button = buttons.get(active)
    button.textContent = '播放'
    button.setAttribute('aria-pressed', 'false')
    button.setAttribute('aria-label', '单听' + labels.get(active))
  }
  active = null
  combo.textContent = '播放跳跃'
  combo.disabled = !audio.available || ![...choices.values()].some(input => input.checked)
  status.textContent = message
}

function addRow(parent, id, name, included) {
  const row = document.createElement('div')
  row.className = included ? 'track' : 'track variant'
  const label = document.createElement(included ? 'label' : 'span')
  label.textContent = name
  if (included) {
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.checked = true
    input.id = 'include-' + id
    input.setAttribute('aria-label', '加入组合：' + name)
    label.htmlFor = input.id
    choices.set(id, input)
    input.onchange = () => stop([...choices.values()].some(item => item.checked)
      ? '组合已更新，可重新播放' : '勾选至少一项，或点击单听')
    row.append(input)
  }
  const button = document.createElement('button')
  button.textContent = '播放'
  button.setAttribute('aria-label', '单听' + name)
  button.setAttribute('aria-pressed', 'false')
  button.disabled = !audio.available
  button.onclick = () => play(id)
  buttons.set(id, button)
  row.append(label, button)
  parent.append(row)
}

async function play(id) {
  const wasPlaying = active === id
  stop('已停止')
  if (wasPlaying) return
  const token = generation
  active = id
  status.textContent = '正在准备声音…'
  if (id === 'combo') combo.textContent = '停止播放'
  else {
    const button = buttons.get(id)
    button.textContent = '停止'
    button.setAttribute('aria-label', '停止' + labels.get(id))
    button.setAttribute('aria-pressed', 'true')
  }
  const ready = await audio.wake()
  if (token !== generation) return
  if (!ready) return stop('音频未能启动，请再次点击播放')
  const later = (ms, action) => timers.push(setTimeout(action, ms))
  const end = ms => later(ms, () => stop('试听结束'))
  if (id !== 'combo') {
    status.textContent = '单听：' + labels.get(id)
    if (id === 'charge') {
      audio.startCharge(performance.now(), guide)
      end(hold)
    } else if (['normal', 'perfect', 'miss'].includes(id)) {
      audio.land(id)
      end(240)
    } else {
      const assisted = id === 'assist'
      const duration = assisted ? assistedFlight : flight
      audio.takeOff(duration, assisted ? 0.72 : power, performance.now(), assisted, guide, new Set([id]))
      end(duration)
    }
    return
  }
  const mix = new Set([...choices].filter(([, input]) => input.checked).map(([key]) => key))
  const start = performance.now()
  cursor.hidden = false
  function drawCursor() {
    const progress = Math.min(1, (performance.now() - start) / total)
    cursor.style.transform = 'translateX(' + progress * (timeline.clientWidth - 3) + 'px)'
    if (progress < 1) frame = requestAnimationFrame(drawCursor)
  }
  drawCursor()
  status.textContent = '组合播放 · 蓄力'
  if (mix.has('charge')) audio.startCharge(start, guide)
  later(hold, () => {
    status.textContent = '组合播放 · 起跳与飞行'
    audio.takeOff(flight, power, start + hold, false, guide, mix)
  })
  later(hold + flight, () => {
    status.textContent = '组合播放 · 落地'
    if (mix.has('normal')) audio.land('normal')
    else audio.stopFlight()
  })
  end(total)
}

for (const [id, name] of tracks) addRow(document.querySelector('#tracks'), id, name, true)
for (const [id, name] of variants) addRow(document.querySelector('#variants'), id, name, false)
timeline.style.gridTemplateColumns = [hold, flight, landingTail].map(ms => ms + 'fr').join(' ')
document.querySelector('#length').textContent = (total / 1000).toFixed(2) + ' 秒'
combo.onclick = () => play('combo')
stop(audio.available ? '准备试听' : '当前浏览器无法播放 Web Audio 音效')
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop('已停止')
  audio.setHidden(document.hidden)
})
