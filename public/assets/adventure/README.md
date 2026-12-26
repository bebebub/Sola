# SOLA Adventure assets v0.5

## Included
- Three generated panoramic scene backgrounds: blue budget, green savings, gold installments.
- Start sign, finish flag, passed checkpoint, active checkpoint, pending checkpoint SVG markers.
- Paired Papa Rio & Mamah Dela animation frames remain in `../characters/rio-dela-pair/frames/`.

## Animation
On mount, the adventure card initializes the trail fill and paired sprite at START, then animates both to the actual progress. The walking frames alternate only during travel. At arrival, the pair stops and switches to the expression selected from the current financial state. Reduced-motion preferences skip travel and show the final state.

## Brand logos
Existing local SVG marks are guaranteed fallbacks. `npm run assets:sync` attempts to fetch supported Indonesian finance marks from `idn-finlogos` CDN. The library artwork is CC BY-NC 4.0; commercial use requires permission from relevant brand owners. See `../brands/manifest.json`.
