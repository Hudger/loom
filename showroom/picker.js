import { ICONS } from '@kineticons/core/icons'
import { stringify, render, stylesheet } from '@kineticons/core'

const yard = `tractor shovel mound-shovel sprout leaf shrub tree pine-tree forest flower flower-2 plant-pot
  fence axe pickaxe clover palm-tree leafy-green rose park stone mountain droplets droplet rain
  sun sun-shower cloud-rain-wind thermometer wind snowflake truck truck-electric hard-hat
  hammer wrench ruler scissors brush broom house map-pin route calendar-check clipboard-list`.split(/\s+/)
const keywords = {
  tractor: 'mower mowing lawn maintenance grass',
  shovel: 'dirt soil trench spade garden',
  'mound-shovel': 'dirt mulch soil garden',
  droplets: 'irrigation sprinkler watering',
  scissors: 'hedge pruning trimming shears',
  shrub: 'bush hedge garden',
  sprout: 'planting nursery garden',
  stone: 'gravel hardscape pavers',
  fence: 'yard gates landscaping',
}

export function initPicker(copy) {
  const search = document.querySelector('#icon-search')
  const group = document.querySelector('#icon-group')
  const style = document.querySelector('#icon-variant')
  const grid = document.querySelector('#glyphs')
  const count = document.querySelector('#icon-count')
  const pager = document.querySelector('.picker .pager')
  const css = document.head.appendChild(document.createElement('style'))
  const catalog = new Map(ICONS.map((icon) => [icon.name, icon]))
  const groups = ['Landscaping', 'All icons']
  for (const category of [...new Set(ICONS.map((d) => d.category))].sort()) {
    group.add(new Option(category[0].toUpperCase() + category.slice(1), category))
  }
  const pageSize = 48
  let page = 0
  function show() {
    const query = search.value.trim().toLowerCase().split(/\s+/)
    const icons =
      group.value === groups[0]
        ? yard.map((id) => catalog.get(id)).filter(Boolean)
        : ICONS.filter((d) => group.value === groups[1] || d.category === group.value)
    const matches = icons.filter((d) => {
      const words = [
        d.title,
        d.name,
        d.category,
        ...d.tags,
        keywords[d.name],
        yard.includes(d.name) ? 'landscape landscaping' : '',
      ]
        .join(' ')
        .toLowerCase()
      return query.every((q) => words.includes(q))
    })
    const variant = style.value.toLowerCase()
    const visible = matches.slice(page * pageSize, (page + 1) * pageSize)
    css.textContent = stylesheet(visible)
    grid.replaceChildren()
    for (const def of visible) {
      const button = document.createElement('button')
      button.title = `${def.title} · ${def.motionNote}`
      button.innerHTML = stringify(render(def, { size: 30, variant }))
      button.appendChild(document.createElement('span')).textContent = def.name
      button.onclick = () => copy(`hudger.icon("${def.name}", 30, "${variant}")`)
      grid.append(button)
    }
    count.textContent = matches.length
      ? `${matches.length.toLocaleString('en-US')} ${matches.length === 1 ? 'icon' : 'icons'}`
      : 'No icons found. Try another term or collection.'
    pager.hidden = matches.length <= pageSize
    pager.querySelector('span').textContent = `${page + 1} / ${Math.ceil(matches.length / pageSize)}`
    pager.firstElementChild.disabled = page === 0
    pager.lastElementChild.disabled = (page + 1) * pageSize >= matches.length
  }
  pager.onclick = (e) => {
    const action = e.target.closest('button')?.dataset.action
    if (!action) return
    page += action === 'more-icons' ? 1 : -1
    show()
    search.focus({ preventScroll: true })
    search.scrollIntoView({ block: 'center' })
  }
  search.oninput = () => {
    if (group.value === groups[0] && search.value.trim()) group.selectedIndex = 1
    page = 0
    show()
  }
  group.onchange = () => {
    page = 0
    show()
  }
  style.onchange = show
  show()
}
