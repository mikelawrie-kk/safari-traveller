# Safari Traveller brand kit

The brand Mike approved on 1 Dec 2026: a gold elephant on its own strip of ground, beside (or above) the name in wide capitals.
The full guide, including the stacked logo, the social kit and the rules, is on the brand canvas: https://claude.ai/artifact/LkV2hGEeQpnvVZ487PCqsj

| Colour | Hex | Use |
| --- | --- | --- |
| Leadwood | #2B2420 | Reading text, dark backgrounds, main buttons |
| Ivory | #F7F2E8 | Page background |
| Sand | #E6DAC6 | Tinted panels, borders |
| Brass | #C8A662 | The elephant on dark, accents |
| Bronze | #7A5D29 | Links and small capital labels on light backgrounds |
| Mopane | #5C654B | Used sparingly |
| Red soil | #8E4A30 | Used sparingly |
| Stone | #6A6156 | Quiet text |

On light backgrounds the elephant is #A07E3A, because brass is too faint on ivory.

**Fonts (all free on Google Fonts):** Cinzel for the name and short labels in capitals, never sentences. Newsreader for headings. Jost for paragraphs, forms and buttons.

**What is in this folder**
- `source/logo-horizontal-colour.svg.txt`: the one approved file everything else is made from. Do not edit it; the build checks it has not changed.
- `logos/svg` and `logos/png`: horizontal logo and elephant alone, each in colour, reversed (for dark backgrounds), black and white.
- `favicons`, `social` (share image, profile picture), `tokens.css`, `tokens.json`.
- The stacked logo (the main logo for print and large uses) is on the brand canvas and has not been exported here yet.

**How the files were made:** the colour horizontal logo is the approved file itself. The reversed, black and white versions and the elephant alone are the same outlines recoloured with the colours above. Rebuild with `node scripts/build-brand.mjs`.

**Rules:** never stretch, tilt, recolour or add effects. Keep clear space equal to the height of the S in SAFARI. Smallest sizes: horizontal 170 px wide, elephant 16 px high. Never put text on a photo without darkening the photo first. No thin or script typefaces. No stock wildlife pictures or computer-made animals.
