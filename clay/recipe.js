// Pure: shared by the showroom's recipe editor and the OpenCode CLI.
export const motions = ['float', 'sway', 'pop', 'none']
export const style =
  'Hudger style: soft thumb-smoothed matte polymer clay, gently pillowy rounded bevels, subtle micro-grain, muted but saturated brand violet #7342F4, lilac #C6AFFF, warm oat #FFF5DD, natural sage green and honey yellow #F6BD49. Bright diffuse studio lighting from upper left, soft ambient occlusion ONLY on the objects, clean crisp unoutlined edges, soft 3/4 front view slightly above, little handcrafted irregularities.'

export function recipe(input) {
  const allowed = ['subjects', 'kind', 'size', 'motion', 'background']
  if (!input || typeof input !== 'object' || Object.keys(input).some((k) => !allowed.includes(k)))
    throw Error(`Recipe keys: ${allowed.join(', ')}`)
  const { subjects, kind = 'icon', size = 512, motion = 'float', background = 'transparent' } = input
  if (!Array.isArray(subjects) || ![1, 4, 9].includes(subjects.length))
    throw Error('Use 1, 4 or 9 subjects, one per cell.')
  if (!['icon', 'art'].includes(kind) || (kind === 'art' && subjects.length !== 1))
    throw Error('Choose one illustration or a set of icons.')
  if (!Number.isInteger(size) || size < 64 || size > 2048)
    throw Error('Choose a size from 64 to 2048 pixels.')
  if (!motions.includes(motion)) throw Error(`Motion: ${motions.join(', ')}`)
  if (typeof background !== 'string' || !(background === 'transparent' || /^#[0-9a-f]{6}$/i.test(background)))
    throw Error('Use transparent or a six-digit hex color.')
  const names = subjects.map((subject) => {
    if (
      typeof subject !== 'string' ||
      !subject.trim() ||
      subject.length > 360 ||
      /[\u0000-\u001f]/u.test(subject)
    )
      throw Error('Each subject needs 1 to 360 characters on a single line.')
    return subject.trim()
  })
  return { kind, subjects: names, size, motion, background }
}

export function artPrompt(input) {
  const { kind, subjects } = recipe(input)
  const grid = Math.sqrt(subjects.length)
  const layout =
    grid === 1
      ? `ONE original ${kind === 'icon' ? 'soft clay 3D app icon with a bold simple silhouette' : 'soft clay 3D editorial illustration, a single connected miniature diorama with a sculpted base'}. Center the subject in the square.`
      : `An original coherent family of ${subjects.length} carefully crafted soft clay 3D app icons as a precise ${grid} by ${grid} contact sheet. Each icon centered in its own invisible equal square cell. Equally bold silhouettes in every cell.`
  return [
    layout,
    'Use the reference for material, light and color only. Replace the reference objects and obey the requested number of cells.',
    'Square image. Isolate on the SAME flat opaque solid saturated hot pink #FF0088 background extending to every edge. NO dividers, labels, text, numbers, logos, borders, frames, app tile or scenery. Absolutely no floor, no drop shadow, no cast shadow on the background.',
    'Leave a generous clear margin of solid pink around each object: occupy about 70% of each square. No loose parts. Never touch neighboring cells or the canvas edges.',
    ...subjects.map((subject, i) =>
      grid === 1
        ? `Subject: ${subject}.`
        : `Row ${Math.floor(i / grid) + 1}, column ${(i % grid) + 1} (from top left), center ${Math.round((((i % grid) + 0.5) * 100) / grid)}%,${Math.round(((Math.floor(i / grid) + 0.5) * 100) / grid)}%: ${subject}.`,
    ),
    style,
    'No pink or magenta on subjects, no color spill from background, no dark contour. Float separately on pure hot pink solid matte.',
  ].join('\n')
}
