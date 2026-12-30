let noticeTimer
let notice

export function toast(message, undo) {
  clearTimeout(noticeTimer)
  notice?.remove()
  notice = document.createElement('div')
  notice.className = 'h-notice'
  notice.setAttribute('role', 'status')
  notice.append(message)
  if (typeof undo === 'function') {
    const button = document.createElement('button')
    button.textContent = 'Undo'
    button.addEventListener('click', () => {
      notice.remove()
      undo()
    })
    notice.append(button)
  }
  const item = notice
  const dismiss = () => {
    if (item !== notice) return
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => item.remove(), undo ? 9000 : 3200)
  }
  const pause = () => clearTimeout(noticeTimer)
  notice.addEventListener('pointerenter', pause)
  notice.addEventListener('focusin', pause)
  notice.addEventListener('pointerleave', dismiss)
  notice.addEventListener('focusout', dismiss)
  const host =
    document.querySelector('dialog:modal') || document.querySelector('[data-ctl-toasts]') || document.body
  host.append(notice)
  dismiss()
}

export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // HTTP LAN previews have no Clipboard API. Leave the text selectable on failure.
    const box = document.createElement('textarea')
    box.value = text
    box.style.cssText = 'position:fixed;left:0;top:0;opacity:0'
    const trigger = document.activeElement
    ;(document.querySelector('dialog:modal') || document.body).append(box)
    box.select()
    const ok = document.execCommand('copy')
    box.remove()
    trigger?.focus({ preventScroll: true })
    if (!ok) return window.prompt('Copy this text', text)
  }
  toast('Copied to clipboard')
}
