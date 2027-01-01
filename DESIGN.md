---
version: alpha
name: Hudger
description: A field service toolkit for offices, crews, and the customers who book them.
colors:
  primary: "#7342F4"
  on-primary: "#FFFFFF"
  neutral: "#FFFFFF"
  surface: "#FFFFFF"
  on-surface: "#18161D"
  muted: "#62606A"
  error: "#B82842"
typography:
  display:
    fontFamily: Recoleta
    fontWeight: 400
    fontSize: 46px
    lineHeight: 1.17
    letterSpacing: -0.03em
  headline:
    fontFamily: Recoleta
    fontWeight: 400
    fontSize: 24px
    lineHeight: 1.24
  body:
    fontFamily: Manrope
    fontWeight: 500
    fontSize: 14px
    lineHeight: 1.5
  label:
    fontFamily: Manrope
    fontWeight: 620
    fontSize: 14px
    lineHeight: 1.2
rounded:
  sm: 4px
  md: 7px
  lg: 12px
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

Lead with the work: a price and the next action in a pipeline, or the problem and its address in an inbox. Make the component easy to find, try and copy. Show the grid for visual browsing and the list for finding a Blood call.

## Colors

Use the supplied outlined Loop lockups on a quiet surface. Use the reverse artwork on black. The signature replaces the initial h; the horizontal lockup keeps the full name beside the symbol. Reserve solid Violet for actions and the brand. Show the service and time on colored appointments, and mark priority with a word as well as ink.

| Token | Dark |
|---|---|
| bg | #000000 |
| surface | #0B0B0B |
| raised | #141414 |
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

Use Recoleta Regular (400) for page titles and major headings. Reserve Medium (500) for small display type and key figures. Use the supplied outlined wordmark with its optical spacing. Recoleta is licensed separately; builds without the webfonts fall back to Georgia or the system serif. Use Manrope 500 for reading, 620–650 for controls and record names, tabular numbers for amounts, and JetBrains Mono for code. Use ordinary sentence case for navigation and filters.

## Layout

Align navigation icons on a common axis. Open the active collection and keep the other groups collapsible. Leave the van illustration on the template overview. Use a single ruled sheet for connected work instead of stacking panels. On narrow screens switch the catalog filters to a select and let controls wrap before truncating a name or value.

The desktop sidebar folds to a 64px rail. Put the fold control beside the Loop, then below it on the same axis. Keep primary routes one click away. On web, grouped destinations open in labeled flyouts. In a native window, selecting a folded group can expand it in place. Preserve the active route and all unfinished work.

Use one ink plate for the current page. When its branch closes, tint the parent instead. A quieter hover follows the pointer independently. Keep the labels and focus targets still. Move the plate and reveal a branch in 175ms; fold the width in 120ms. Move rows together, never in sequence. With reduced motion, go directly to the destination.

Use a floating island for three to five top-level phone destinations. Put a 20px symbol over a short, visible label. The current symbol sits on a 42 × 28 ink plate. Leave the capsule opaque and the area around it transparent. Reserve the whole height in the scroll layout, including the bottom safe area. Move the island out of the way of the keyboard and allow labels to grow with text size. For long catalogs like the showroom, use a full drawer instead.

Use `--space-1` through `--space-6` on a 4px grid for controls and rows. Reserve `--space-8` and `--space-12` for separating sections. Use `--float-shadow` for elevated search and dialogs, never as a standing border for every card. In command menus, keep keyboard focus in the field while moving the active result. Return focus on cancel and restore the selected card on return.

## Elevation & Depth

A hairline separates the work from its surroundings. Reserve stronger shadow for floating surfaces.

## Shapes

The angled oval on the current page and in appointments echoes the Loop. Use a 4px radius for short status labels, 7px for controls and 12px for independent containers. Reserve full rounding for genuinely circular or sliding elements.

## Components

Prefer native controls. Keep the pure Blood API in loom, browser exports in `wasm/bridge` and sample content in showroom. Compose new screens from functions, not copies of their output.

Show each piece with a live example and copyable Blood. Keep connected examples together when hiding another part would break the interaction. Use the stage money line for the proportions and exact values of work at each stage. Filtering and clearing must work from the text labels too. Offer a named handoff and visible Undo without requiring drag.

Follow [Dither UI’s print screens](https://dither-ui.com/docs/print-screens/). Place the densest ink at the baseline and let it thin toward a sharp cap or contour. Use ordered pixels for a single series, a distinct stripe for comparison and fine ticks for goals. Repeat each series pattern in its key. Preserve units, zero baselines and a readable value for every mark, including when motion is off. Never texture a label or the entire application canvas.

Apply this to small bars and progress indicators too, including generated Canvas scenes, thumbnails and exports. Use the masks in `loom/plot.css` and the shared `chartMasks()` asset pass. A screen repeats a 4×4 cell pattern at a fixed pitch. For a stretched SVG, apply `.h-ink-dither` to the outer fill layer and draw strokes separately. Reveal ink with a clip or opacity rather than scaling its pixels. Check both the real example and its thumbnail: a pattern that collapses to a solid fill at small sizes does not pass.

Let a selected figure change a shared chart. Distinguish the preceding period by a dashed line and a named date range. Hover is for inspection; a click or arrow key keeps a reading selected. Offer day buttons for touch and a route from the total to the records behind it. The [Stripe analytics](https://docs.stripe.com/payments/analytics) comparison and [Attio reporting](https://attio.com/help/reference/managing-your-data/dashboard-and-reports/build-a-sales-reporting-dashboard) views are useful references for this pattern.

## Illustration

Use [Hudger Clay](clay/README.md) where one friendly object helps someone understand a state or remember a service. A calendar can confirm a visit, a truck can introduce dispatch, and a miniature garden can carry a welcome banner. Pick one focal point. Keep Kineticons for navigation, dense tables, row actions and small buttons. Never make someone decode an image to understand a status.

Use the same matte texture, upper-left light and violet, oat, sage and honey palette on both themes. Place the transparent image directly on its surface. Start with a still. Keep the loop optional and honor reduced motion.

## Do's and Don'ts

Use local assets. Name icon-only actions. Don't rely on dragging or color alone. Never imply a demo sent a message or charged a card. Keep photo evidence in the record, not as a cover on every work item. Avoid social-feed styling: no nested elevated cards, avatar rows, decorative pills or hover lift on static metrics.

## Behaviors

Change light and dark as one surface. Resolve the initial theme before paint. For explicit changes use `themeSwitcher` and one 230ms fade over the finished palette, not a separate transition on every card, icon and chart. Reduced motion swaps immediately.

Use `--snap` (100ms) for press feedback, `--fast` (150ms) for local color changes and `--move` (230ms) for moving a surface. Settle with `--ease` and dismiss with `--ease-exit`. Reserve `--reveal` (360ms) for an occasional chart or illustration, never a delay before interaction. Kineticons play on focus or hover. Respect reduced motion. Keep undo near the last change.

## Surfaces

Light and dark, touch and pointer. Printed estimates omit the shell. Use a flat ground and a single illustrated brand moment.

For [native clients](native/guide.md), use the same ink and spacing through
`loom_native.profile`. Keep primary controls at least 44 pt on iPhone and
iPad, 48 dp on Android and 40 pt on desktop. Adapt navigation to the window,
not the device name. Preserve stable selection IDs, focus, scroll position
and drafts across layout changes. Use system text scaling and secure fields.
Give progress an exact spoken reading and keep the print plate on the mark.

The Studio deliberately changes type, spacing and composition. Afterlight gives the entire opening view to the lighting control and a pair of matched photos. Understory uses botanical plates, seasonal navigation and Literata. Drystack pairs expanded Archivo with a scaled elevation and a high-contrast job ticket. Frontline uses condensed Archivo, a timed map and a route list that works without the map. Keep each site's styling local. The showroom around them stays recognizably Hudger.

## Decisions

Native HTML keeps links, labels, browser search and keyboard interaction intact. Share pricing and placement between native Blood tests and the browser via Wasm. Use Blood Web for new interactive screens. Keep business rules and reusable visual tokens in the core package so the same interface can be composed without a framework.
