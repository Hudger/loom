---
version: alpha
name: Hudger
description: A field service toolkit for offices, crews, and the customers who book them.
colors:
  primary: "#7342F4"
  on-primary: "#FFFFFF"
  neutral: "#FAFAFD"
  surface: "#FFFFFF"
  on-surface: "#201A32"
  muted: "#696478"
  error: "#B82842"
typography:
  display:
    fontFamily: Gabarito
    fontWeight: 750
    fontSize: 56px
    lineHeight: 1.05
    letterSpacing: -0.035em
  headline:
    fontFamily: Gabarito
    fontWeight: 650
    fontSize: 24px
    lineHeight: 1.2
  body:
    fontFamily: Manrope
    fontWeight: 500
    fontSize: 14px
    lineHeight: 1.5
  label:
    fontFamily: Manrope
    fontWeight: 700
    fontSize: 14px
    lineHeight: 1.2
rounded:
  sm: 6px
  md: 10px
  lg: 16px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 48px
components:
  page:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
    typography: "{typography.body}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: 38px
  input-error:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
---
## Overview

Use the showroom to answer two questions: how does this work on a busy day, and which Blood component does it take? Start with a working crew schedule, not a screenshot.

## Colors

Use the Loop artwork on Mist, never reset it in a font. Reserve solid Violet for primary actions. Color identifies work on the board; always show the service and time too.

| Token | Dark |
|---|---|
| bg | #000000 |
| surface | #0E0E0E |
| soft | #171717 |
| hover | #202020 |
| ink | #F8F8F8 |
| muted | #ABABAB |
| line | #2B2B2B |
| edge | #464646 |
| field-edge | #707070 |
| accent | #7342F4 |

Dark mode is black, not purple. Keep canvas, rail, toolbar, dialog, inputs,
hover and selection fills achromatic. Use the moonlit illustration and the
reverse logo. Color belongs to actions, status, data, and the mark itself.
Use `--selected` for highlighted text and `--focus` for focus rings.

## Typography

Gabarito gives the big type the same broad curves as the mark. Manrope for controls and records. Use tabular figures on the board, JetBrains Mono for code.

## Layout

Align navigation icons on a common axis. Keep the copy clear of the van. At narrow widths stack the artwork, swap lanes for a day list, and allow the example tabs to scroll.

## Elevation & Depth

A hairline separates the work from its surroundings. Reserve stronger shadow for floating surfaces.

## Shapes

The angled oval in each appointment echoes the counter in the Loop symbol. Use larger radii on containers than on controls.

## Components

Prefer native controls. Keep the pure Blood API in hudger, browser exports in bridge and sample content in showroom. Compose new screens from functions, not copies of their output.

Lead with the component library. Present each piece out of context first, with a live example and copyable Blood. Keep connected examples together when hiding another part would break the interaction.

Data displays follow [DitherUI’s chart direction](https://ditherui.dev/docs/components/chart). Draw a crisp edge over ordered pixels for continuous trends, use stripes against solid ink for comparison, and use fine ticks for goals and status history. Keep text outside masks. Preserve units, zero baselines and a readable value for every mark, including when motion is off. Never texture a label or the entire application canvas.

## Illustration

Use [Hudger Clay](clay/README.md) where one friendly object helps someone understand a state or remember a service. A calendar can confirm a visit, a truck can introduce dispatch, and a miniature garden can carry a welcome banner. Pick one focal point. Keep Kineticons for navigation, dense tables, row actions and small buttons. Never make someone decode an image to understand a status.

Use the same matte texture, upper-left light and violet, oat, sage and honey palette on both themes. Place the transparent image directly on its surface. Start with a still. Keep the loop optional and honor reduced motion.

## Do's and Don'ts

Use local assets. Name icon-only actions. Don't rely on dragging or color alone. Never imply a demo sent a message or charged a card.

## Behaviors

Use quiet motion on intent. Short moves settle within 240ms; Kineticons play on focus or hover. Respect reduced motion. Keep undo near the last change.

## Surfaces

Light and dark, touch and pointer. Printed estimates omit the shell. Use a flat ground and a single illustrated brand moment.

The Studio deliberately changes type, spacing and composition. Afterlight gives the entire opening view to the lighting control and a pair of matched photos. Understory uses botanical plates, seasonal navigation and Literata. Drystack pairs expanded Archivo with a scaled elevation and a high-contrast job ticket. Frontline uses condensed Archivo, a timed map and a route list that works without the map. Keep each site's styling local. The showroom around them stays recognizably Hudger.

## Decisions

Native HTML keeps links, labels, browser search and keyboard interaction intact. Share pricing and placement between native Blood tests and the browser via Wasm. Use Blood Web for new interactive screens. Keep business rules and reusable visual tokens in the core package so the same interface can be composed without a framework.
