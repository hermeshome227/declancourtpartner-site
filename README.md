# Declan Court Partners — website

Static site for **declancourtpartner.com**: a Hong Kong ITF junior offering
match-pace sparring sessions during school holidays.

No build step, no framework, no dependencies. Edit the files and push.

## Files

| File | Purpose |
|---|---|
| `index.html` | The whole site — one page |
| `privacy.html` | Privacy note (PDPO) |
| `terms.html` | Terms & Conditions accepted at booking |
| `styles.css` | All styling, append-only override layers at the bottom |
| `main.js` | Availability, booking form, EmailJS send |
| `assets/` | Photos and video |

## The two things you will actually edit

**1. Your diary** — `main.js`, near the top of the availability block:

```js
var RANGE_START = "2026-12-14";   // first day you're in Hong Kong
var RANGE_END   = "2027-01-05";   // last day
var AWAY   = ["2026-12-20", ...]; // whole days off
var BOOKED = { "2026-12-14": ["08:00"] };  // sessions sold
var WEEKLY = { 6: [["12:00", "16:00"]] };  // standing block, 6 = Saturday
```

Every hour is open unless it appears in one of those. Nothing else needs
touching — the day chips, the "Next open" line and the time dropdown all derive
from them.

**2. Your holiday window** — bump `RANGE_START` / `RANGE_END` before each trip
home.

## Booking form

Submissions POST to EmailJS and land in `declancourtpartner@gmail.com`. The
EmailJS IDs live in `CFG` at the top of `main.js` and are **public by design** —
they ship to every visitor. Never put an account token there.

## Not in this repo

`SITE-COPY.txt` (the numbered proofreading export) is git-ignored on purpose.
It is a review tool, not site content.

## Deploy

GitHub Pages, `main` branch, root folder. Custom domain via the `CNAME` file.
