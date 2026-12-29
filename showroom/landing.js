// showroom/landing.js — booking dialog wiring for the landing example.
// Called once after DOM ready as initLanding(book). book is synchronous:
// book({ name, service, address }) returns the allocated slot as a string,
// or an empty string when full. All strings are required, max 60 chars.

export function initLanding(book) {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  document.querySelectorAll('[data-landing]').forEach(function (root) {
    if (root.dataset.landingInit) return
    root.dataset.landingInit = '1'

    var dialog = root.querySelector('[data-dialog]')
    var form = root.querySelector('[data-form]')
    if (!dialog || !form) return

    var error = root.querySelector('[data-error]')
    var result = root.querySelector('[data-result]')
    var opener = null

    function showError(msg) {
      error.textContent = msg
      error.hidden = !msg
    }

    function clearResult() {
      result.hidden = true
      while (result.firstChild) result.removeChild(result.firstChild)
    }

    function field(name) {
      var el = form.elements.namedItem(name)
      return el && typeof el.value === 'string' ? el.value.trim() : ''
    }

    root.addEventListener('click', function (ev) {
      var el = ev.target.closest('[data-action]')
      if (!el || !root.contains(el)) return
      var action = el.getAttribute('data-action')

      if (action === 'mk-book') {
        var scope = el.closest('[data-service]')
        var preset = scope ? scope.getAttribute('data-service') : ''
        var select = form.elements.namedItem('service')
        if (select && preset) {
          var match = Array.from(select.options).some(function (o) {
            return o.value === preset
          })
          if (match) select.value = preset
        }
        clearResult()
        showError('')
        form.querySelectorAll('.h-field, .mk-dialog-actions').forEach((el) => (el.hidden = false))
        opener = el
        if (!dialog.open) dialog.showModal()
        var first = form.elements.namedItem('name')
        if (first) first.focus()
      } else if (action === 'mk-pricing') {
        var target = root.querySelector('[data-section="pricing"]')
        if (target) target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
      } else if (action === 'mk-close') {
        dialog.close()
      }
    })

    dialog.addEventListener('click', function (ev) {
      if (ev.target === dialog) dialog.close()
    })

    dialog.addEventListener('close', function () {
      if (opener && document.contains(opener)) opener.focus()
      opener = null
    })

    form.addEventListener('submit', function (ev) {
      ev.preventDefault()
      if (result.querySelector('a')) return
      var name = field('name')
      var service = field('service')
      var address = field('address')

      if (!name || name.length > 60) {
        showError('Add your name (up to 60 characters).')
        return
      }
      if (!service || service.length > 60) {
        showError('Pick a service.')
        return
      }
      if (!address || address.length > 60) {
        showError('Add your street address (up to 60 characters).')
        return
      }
      if (typeof book !== 'function') {
        showError('Sample booking is offline in this preview — call (970) 555-0134.')
        return
      }

      var slot = ''
      try {
        slot = book({ name: name, service: service, address: address })
      } catch (err) {
        showError('That did not go through — check the three fields and try again.')
        return
      }

      showError('')
      clearResult()
      result.hidden = false
      if (!slot) {
        var full = document.createElement('p')
        full.textContent =
          'We are fully booked this week — try another day, or call (970) 555-0134 and we will fit you in.'
        result.appendChild(full)
        return
      }
      var ok = document.createElement('p')
      ok.appendChild(document.createTextNode('You are booked: '))
      var when = document.createElement('strong')
      when.className = 'mk-slot'
      when.textContent = slot
      ok.appendChild(when)
      result.appendChild(ok)
      var link = document.createElement('p')
      var a = document.createElement('a')
      a.href = '#dispatch'
      a.textContent = 'View it on the dispatch board'
      link.appendChild(a)
      result.appendChild(link)
      form.querySelectorAll('.h-field, .mk-dialog-actions').forEach((el) => (el.hidden = true))
      a.focus()
      form.reset()
    })
  })
}
