# Inha Campus Navigator

Walking map for Inha University Yonghyeon campus (인하대학교 용현캠퍼스).

Made for students who need to find buildings, offices, or rooms like `2남 212호` and get walking directions (English / 한국어).

**Live demo:** [https://inha-campus-navigator.vercel.app](https://campus-navigator-alpha-navy.vercel.app/)

> This is a student project, not an official Inha service.

## Screenshots

![Route](docs/screenshots/desktop-route.png)

![Building panel](docs/screenshots/desktop-building.png)

![Dark mode](docs/screenshots/desktop-dark.png)

![Mobile](docs/screenshots/mobile-route.png)

![Map editor](docs/screenshots/map-editor.png)

## Features

- Tabs: Explore (today, next class, route planner), Classes (week grid, walk time between classes, add courses from the semester timetable), Rooms (free classrooms now or at any time), Info
- Building pages show how many classes are in session right now
- Today header: the date and where we are in the semester (week, exams, vacation)
- Building pages with photo, number plate and a Start/Go bar that stays in reach
- Course search for the current semester (code, name or professor)
- Office hours that switch between semester and vacation automatically
- Real campus paths from OpenStreetMap
- Shortest walking route with step-by-step directions
- Step-free option
- Search by building, department, room code, café, etc.
- Use my location (stays on the device)
- My Classes (saved in browser only)
- Building info with sources
- Works offline (PWA)
- Simple map editor (`?edit=1`)

## How to run

```bash
npm install
npm run dev

Open http://localhost:5173

Other commands:

- `npm test` — run tests
- `npm run validate` — check data
- `npm run build` — production build
- `npm run data:build` — rebuild campus data (and semester calendars)
- `npm run courses` — fetch and build this semester's course timetable from sugang.inha.ac.kr
- `npm run reports` — update report files

## Data sources

- Paths and building shapes → OpenStreetMap
- Building names, offices, facilities → official inha.ac.kr pages
- Photos → Wikimedia Commons or our own photos

## Room codes

Examples that work:

- `2남 212호`
- `하이테크 1012`
- `60주년 901A호`

## Map Editor

Open with `?edit=1` to fix entrances, paths, or amenities.  
Export the edits and put the file in `data-raw/edits/`, then run `npm run data:build`.

## Known gaps

- Many indoor amenities still need checking on campus
- Most buildings still need photos (see `PHOTOS-TODO.md`)
- Some office and library info is incomplete

## Credits

- Map data © OpenStreetMap contributors
- Photos from Wikimedia Commons
- Everything else is student work
