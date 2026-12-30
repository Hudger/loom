import { initMedia } from './media.js'

const $ = (selector) => document.querySelector(selector)
const root = document.documentElement
const mode = $('.fx-mode')
const menu = $('.fx-menu')
const nav = $('.fx-nav')

initMedia($('#result'))

// A reply can be replaced by the next answer directly under the pointer.
// Keep a rapid second tap from answering twice or immediately undoing Book.
let lastPress
$('.fx-demo').addEventListener(
  'click',
  (event) => {
    if (!event.detail || !event.target.closest('.fx-replies, .fx-crew .fx-fill')) return
    const { timeStamp, clientX, clientY } = event
    if (
      lastPress &&
      timeStamp - lastPress.timeStamp < 330 &&
      Math.hypot(clientX - lastPress.clientX, clientY - lastPress.clientY) < 12
    ) {
      event.preventDefault()
      event.stopPropagation()
      return
    }
    lastPress = { timeStamp, clientX, clientY }
  },
  true,
)

// Change only this tour, not the user's main kit preference.
const paintTheme = () => mode.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'))
paintTheme()
mode.onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
  paintTheme()
}

function menuOpen(open) {
  menu.setAttribute('aria-expanded', String(open))
  nav.classList.toggle('is-open', open)
}
menu.onclick = () => {
  const open = !nav.classList.contains('is-open')
  menuOpen(open)
  if (open) $('#fx-links a').focus({ preventScroll: true })
}
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav.classList.contains('is-open')) {
    menuOpen(false)
    menu.focus()
  }
})
document.addEventListener('focusin', (event) => {
  if (!nav.contains(event.target)) menuOpen(false)
})
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target)) menuOpen(false)
  if (event.target.closest('.fx-print')) window.print()
})
matchMedia('(max-width: 860px)').onchange = () => menuOpen(false)

// Optional, explicit playback of the visible script. Never use a network voice,
// request a microphone, or keep speaking after the user changes the answer.
function enableReadback(synth) {
  const button = $('.fx-listen')
  const label = button.querySelector('span')
  let voice, active
  const finish = () => {
    active = undefined
    label.textContent = 'Hear this line'
    button.setAttribute('aria-pressed', 'false')
  }
  const stop = () => {
    if (!active) return
    finish()
    synth.cancel()
  }
  const available = () => {
    voice = synth.getVoices().find((item) => item.localService && /^en[-_]/i.test(item.lang))
    button.hidden = !voice
    if (!voice) stop()
  }
  finish()
  available()
  synth.addEventListener('voiceschanged', available)
  button.onclick = () => {
    if (active) return stop()
    if (!voice) return
    const line = new SpeechSynthesisUtterance($('.fx-question').textContent)
    line.voice = voice
    line.lang = voice.lang
    line.onend = () => {
      if (line === active) finish()
    }
    line.onerror = () => {
      if (line !== active) return
      finish()
      label.textContent = 'Retry playback'
    }
    active = line
    button.setAttribute('aria-pressed', 'true')
    label.textContent = 'Stop playback'
    synth.speak(line)
  }
  $('.fx-demo').addEventListener('click', stop, true)
  window.addEventListener('pagehide', stop)
}
if ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window)
  enableReadback(window.speechSynthesis)
