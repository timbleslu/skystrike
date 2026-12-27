# ADR-0009 — Every screen is a shot of the game

**Status:** Accepted (2026-12-27).

## Context
The menus were pages of panels: cards, badges and glowing letters over a dark gradient, in four selectable looks. The same facts stood on several screens, the campaign took five screens to reach a mission, and nothing showed the world the game draws so well. Each look multiplied what had to be checked.

## Decision
- **The live world stands behind every menu** (`backdrop.js`): the sky at home, the land of the act from above, the place of the last fight after it. A device that draws at the low tier, or asks for less motion, gets one still picture.
- **Letters on aircraft are the only ornament.** `Marking` (class `.mark`) is the stencil of tail codes and is for names of things: jet, mission, mode, squadron. Everything else is B612, the typeface of cockpit displays. Sentence case. No glyph icons, glow, tilted panels or boxes around text; a gradient of the sky's dark blue (`.screen::before`) makes text readable.
- **One lead and one button per screen.** `.go`, in the squadron's colour, does what the screen is for and names it ("Fly Glass Storm"). Other actions are plain words (`.plain`), choices are words in a row with the chosen one underlined (`.pick`). `verify-menus` counts the yellow buttons.
- **Colours are roles** in `css/base.css`: `--altitude` ground, `--paint` text, `--ghost` quiet text, `--squad` the player, `--hostile`, `--friend`. The flight display takes its own from the scheme the player chose (`theme.js`).
- **The player customizes the squadron, not the menu:** colour, emblem, name, tail code, sky at home, how much the flight display shows, camera and shakes. All of it is for looks: the rules may not read those settings (`tests/source-rules.test.js`), and `verify-repeat` flies the same fight with them changed.

## Consequences
- ➕ From the hangar to a campaign flight in two clicks.
- ➕ One look to check instead of four, in three languages and seven sizes (`verify-menu-fit`, `verify-touch-hud`).
- ➕ A new jet, act or mode gets its screen from its data: the name is the design.
- ➖ The four menu looks are gone. A palette chosen before 2.1 is kept as the colour of the flight display.
- ➖ Text on a live picture needs its gradient checked over the brightest land (Last Light, daylight snow).
