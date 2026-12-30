import { initCommands } from './command.js'
import { componentInfo, componentSearch, openSaved } from './catalog.js'
import { normalize, searchRank } from './component-index.js'

const suggestions = [
  '#reports/operations-dashboard',
  '#crm/sales-pipeline',
  '#scheduling/visit-planner',
  '#billing/invoice-worklist',
  '#crm/dispatch-inbox',
  '#crm/crew-day-sheet',
]
const historyKey = 'hudger.kit.recent'
const limit = 4
const icon = (el) => el?.querySelector('svg')

export function initFinder(nav) {
  const dialog = document.querySelector('#finder')
  const trigger = document.querySelector('.toolbar [data-action=search]')
  const theme = document.querySelector('.toolbar [data-action=theme]')
  const bookmark = document.querySelector('#catalog-saved')
  const mac = /Mac|iPhone|iPad/.test(navigator.platform)
  trigger.querySelector('kbd').textContent = mac ? '⌘ K' : 'Ctrl K'
  const pages = nav.map((link) => {
    const article = document.querySelector(`[data-page="${link.hash.slice(1)}"]`)
    const headings = article ? [...article.querySelectorAll('h2:not(.spec h2)')] : []
    return { route: link.hash, title: link.textContent, icon: icon(link), headings, group: 'Pages' }
  })
  const icons = new Map(pages.map((p) => [p.route, p.icon]))
  const sites = [...document.querySelectorAll('.study-link')].map((link) => ({
    title: link.querySelector('h2').textContent,
    group: 'Site studio',
    detail: 'Open site ↗',
    text: normalize(link.closest('section').textContent),
    route: link.href,
    icon: icons.get('#studio'),
  }))
  const item = (result, group) => ({ ...result, icon: icons.get(result.route.split('/')[0]), group })
  let recent = []
  try {
    const ids = JSON.parse(sessionStorage.getItem(historyKey))
    if (Array.isArray(ids)) recent = ids.filter((r) => componentInfo(r)).slice(0, limit)
  } catch {}
  function remember() {
    const route = location.hash
    if (!componentInfo(route)) return
    recent = [route, ...recent.filter((id) => id !== route)].slice(0, limit)
    try { sessionStorage.setItem(historyKey, JSON.stringify(recent)) } catch {}
  }
  remember()
  window.addEventListener('hashchange', remember)

  function find(query) {
    const dark = document.documentElement.dataset.theme === 'dark'
    const component = document.querySelector('.single-component .spec:not([hidden])')
    const context = []
    if (component) {
      const save = component.querySelector('[data-action=save-spec]')
      const copy = component.querySelector('[data-action=copy-spec]')
      context.push(
        { title: 'Copy Blood', icon: icon(copy), run: () => copy.click(), group: 'This component' },
        { title: save.title, icon: icon(save), run: () => save.click(), group: 'This component' },
      )
    }
    const actions = [
      { title: 'Open saved components', aliases: ['saved', 'bookmarks', 'favorites', 'starter sets', 'assemble', 'download blood'], icon: icon(bookmark), run: openSaved },
      { title: dark ? 'Switch to light mode' : 'Switch to dark mode', text: 'theme color appearance', icon: icon(theme.querySelector(dark ? '.night-brand' : '.day-brand')), run: () => theme.click() },
    ].map((a) => ({ ...a, group: 'Actions' }))
    if (!query) {
      const recentItems = recent.filter((r) => r !== location.hash).map((r) => item(componentInfo(r), 'Recent'))
      const picks = suggestions.filter((r) => !recent.includes(r)).map(componentInfo).filter(Boolean)
      return [...context, ...recentItems, ...picks.map((r) => item(r, 'Workflows')), ...actions]
    }

    const components = componentSearch(query).map((r) => item(r, 'Components'))
    const destinations = [...context, ...pages, ...sites, ...actions].flatMap((p) => {
      const rank = searchRank(p, query)
      if (rank < Infinity) return [{ ...p, rank }]
      if (!p.headings || p.route === '#studio') return []
      const heading = p.headings.find((h) => searchRank({ title: h.textContent }, query) < Infinity)
      return heading ? [{ ...p, heading, detail: heading.textContent, rank: 5 }] : []
    })
    // Give the group containing the strongest match the first slot, then
    // keep each group together while preserving ranked order inside it.
    const groups = new Map()
    for (const match of [...components, ...destinations].sort((a, b) => a.rank - b.rank)) {
      if (!groups.has(match.group)) groups.set(match.group, [])
      groups.get(match.group).push(match)
    }
    return [...groups.values()].flat()
  }

  return initCommands(dialog, {
    find,
    select({ route, run, heading }, event) {
      if (run) return run()
      if (event.metaKey || event.ctrlKey) {
        window.open(route, '_blank', 'noopener')
        return
      }
      if (route === location.hash) document.querySelector('main').focus()
      else location.assign(route)
      if (heading) requestAnimationFrame(() => heading.scrollIntoView({ block: 'center' }))
    },
  })
}
