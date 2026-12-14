# Art direction: fix list

These rules come from research into how small toon-style games actually do this: Messenger's shipped code, plus A Short Hike, Sable, Alba, Lil Gator Game, Night in the Woods, Wind Waker, and Nesky's camera notes. They replace the first pass, which looked generic. The goal is the same *kind* of craft, not copying any one game's look.

## What was wrong (first pass)

- **Cutscenes:** letterbox bars, a giant title and auto-typed subtitles felt like a template, not like these games. Small toon games don't cut away. They blend the follow camera toward a framing, then blend back, and the player advances the text.
- **UI:**
  - Rounded pills with soft shadows and a typewriter caret: that's stock web UI.
  - Games in this style use slightly crooked, hand-cut cards, hard offset shadows with no blur, and hand-lettered all-caps text that pops in per glyph and "boils" a little.
- **Big voxel name over the road at the start:** it meant nothing to the visitor. Zone names belong in an area title, not a floating gate.
- **Ink lines:** near-black and heavy. Dark slate lines that fade with distance read as drawn.
- **Character:** fixed blinkless eyes and a rigid, metronome walk. Missing:
  - head lag on turns
  - body lean
  - springy backpack and hair
  - quick stops
  - irregular blinks

## Rules

### Dialogue and info box (screen space)

- **Card:**
  - Corners jittered by about 2% so it reads as hand-cut, re-rolled each time it appears.
  - Fill `#F7F5EF`, 2.5 px slate outline `#373F42`.
  - Hard offset shadow `#5E6E7A`: 6 px right and 6 px down, no blur.
- **Size and position:** bottom-centre, about 700 px wide on desktop (full width minus margins on mobile), about 120 px above the bottom.
- **Text:**
  - Hand-lettered, ALL CAPS, about 24 px on desktop and 18 px on mobile, colour `#151515`.
  - Revealed at 35 characters per second. Each glyph pops in over 3 stepped frames; no typewriter caret.
  - The whole text block boils ±0.5 px on a stepped 1.6 Hz loop.
- **Name tag:**
  - A separate jittered card in the zone or speaker colour, sticking out past the box's top-left edge.
  - White all-caps text with a hard dark text shadow.
- **Continue:** a small arrow card. When the text is already shown, scrolling or Space moves to the next line; while it is still appearing, the first press finishes the line.
- **Open/close timing:**
  - Opening: tag first, box after 0.1 s, text after 0.45 s.
  - Closing is fast: 0.15 s.

### Area titles

- **Position:** bottom-left (50 px desktop, 20 px mobile), about 120 px above the bottom.
- **Type:** big blocky uppercase, about 96 px desktop and 52 px mobile, `#F7F5EF` with a hard slate shadow.
- **Per letter:** each letter tilts by a random amount up to ±4°, and the whole word tilts 3°. Letters scale in left to right in stepped frames over 1.5 s.
- **Timing:** hold 4 s, out in 0.35 s. An eyebrow line ("NEW AREA · 3/12") sits above it.
- **Rules:** never shown while dialogue is open, and never re-shown for the zone you just left.

### Cinematic on first entering a zone

- **No letterbox, no hard cuts.** The follow camera blends to a framing of the boy:
  - over 1.3 s, ease `cubic-bezier(0.5, 0, 0.1, 1)`;
  - a 2.5–3.5 m three-quarter front shot, with a different angle per zone.
- **Narration** runs in the dialogue box with Mohit as the speaker. The visitor advances it with scroll, Space or ↓.
- **After the last line:** control returns immediately and the camera blends back over 1.25 s. The area title plays once the narration closes.

### World

- **Only one info object at a time** is staged in the street, 5 m ahead of the boy. Its readable text lives in the box.
- **No floating voxel word gates.**
- **Ink outline:** slate `#373F42`, about 1 px at 1300 px screen height, fading out with distance.

### Character (next pass)

- **Face:** a bigger head and simpler hands. Eyes and mouth as flat shapes (sprites), not modelled spheres.
- **Blinks:** irregular, from overlapping periods.
- **Procedural layer over the walk:**
  - head lags behind turns;
  - body leans into speed changes;
  - spring-driven backpack, hood strings and hair;
  - strong damping at idle so stops are quick;
  - an idle fidget after about 20 s with no input.
