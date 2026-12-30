// Generate the agent-facing JSON Schema from the registry compiled by Blood.
// The renderer also enforces the graph, UTF-8, lexical and cross-field rules.
const catalog = await Bun.file('out/canvas-catalog.json').json()
const text = (maxLength) => ({ type: 'string', minLength: 1, maxLength, pattern: '\\S' })
const integer = (minimum, maximum = 1_000_000_000) => ({ type: 'integer', minimum, maximum })
const object = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})
const array = (items, minItems = 1, maxItems = 24) => ({ type: 'array', items, minItems, maxItems })
const choice = (...values) => ({ type: 'string', enum: values })
const id = { type: 'string', pattern: '^[a-z][a-z0-9_-]{0,39}$' }
const point = object({ label: text(48), value: integer(0) })
const cells = array(text(160), 1, 6)
const formats = {
  id,
  label: text(160),
  initials: text(4),
  body: text(1500),
  unit: text(12),
  boolean: { type: 'boolean' },
  columns: integer(1, 4),
  size: integer(24, 320),
  number: integer(0),
  positive: integer(1),
  percent: integer(0, 100),
  tone: choice('neutral', 'violet', 'green', 'amber', 'blue', 'red', 'rose'),
  gap: choice('tight', 'normal', 'loose'),
  art: choice('plant', 'calendar', 'truck', 'coins', 'map', 'mail', 'weather', 'tools', 'garden', 'watering-can'),
  numbers: array(integer(0), 2),
  strings: array(text(160)),
  headers: cells,
  rows: array(cells),
  series: array(point),
  line: array(point, 2),
  events: array(object({ title: text(160), detail: text(160) })),
}
const ref = (name) => ({ $ref: `#/$defs/${name}` })
const defs = { ...formats }
for (const { name, fields, container } of catalog) {
  const properties = {}
  const required = []
  for (const field of fields) {
    if (!Object.hasOwn(formats, field.format)) throw Error(`Unknown Canvas format ${field.format}`)
    properties[field.name] = ref(field.format)
    if (name === 'Select' && field.name === 'options') properties[field.name].uniqueItems = true
    if (field.required) required.push(field.name)
  }
  const mandatory = ['type']
  if (required.length) mandatory.push('props')
  if (container) mandatory.push('children')
  defs[name] = object(
    {
      type: { const: name },
      props: object(properties, required),
      children: container ? { ...array(ref('id')), uniqueItems: true } : array(ref('id'), 0, 0),
    },
    mandatory,
  )
}
const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Hudger Canvas v1',
  description:
    'UTF-8 JSON up to 24576 bytes. A single tree with root in elements, all elements used once, unique object keys and at most 12 levels. Use plain nonnegative integers. Table rows match header width. Select value must occur in options. Render with loom_canvas before sharing.',
  ...object({
    version: { const: 1 },
    root: ref('id'),
    elements: {
      type: 'object',
      propertyNames: ref('id'),
      minProperties: 1,
      maxProperties: 80,
      additionalProperties: { oneOf: catalog.map((c) => ref(c.name)) },
    },
  }),
  $defs: defs,
}
await Bun.write('dist/assets/canvas.schema.json', JSON.stringify(schema, null, 2) + '\n')
await Bun.write('dist/assets/canvas-catalog.json', JSON.stringify(catalog) + '\n')
