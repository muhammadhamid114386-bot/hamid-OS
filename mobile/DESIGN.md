# Phase 07 locked visual reference

Reference: `ChatGPT Image Dec 9, 2026, 12_23_48 PM.png`, supplied by the owner. It is a tall mobile marketing render, not a device screenshot or a literal dp specification. Device chrome is provided by Android/iOS. No screenshot UI is used as an app background.

## Extraction

| Layer       | Reference reading and native translation                                                                                                                                                                                                                                                            |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grid        | Single scroll column; aligned card edges; only the two KPI cards use equal columns. Home → greeting/weather → My Day → Tasks/Projects pair → Priorities → Project Progress. Fixed five-position dock, four text destinations with the voice orb occupying the middle.                               |
| Typography  | Clean humanist sans; light two-line greeting with a semibold name. Manrope matches the existing web identity. Wordmark 16sp with 2.2sp tracking; greeting 27sp/35sp light, name 31sp/41sp bold; hero title 21sp; card titles 18sp; values 20–32sp; body 12–14sp. Native font scaling stays enabled. |
| Color       | Ground #04121E, deeper #020C15, opaque navy surfaces #102A3B/#0B2232, near-white #F3F8FC, secondary #B0C5D1, accent #8BDDF8, bright #B6F0FF, data blue #51BDEB. No alternate light/purple theme.                                                                                                    |
| Spacing     | 18dp outer inset, 12–18dp card gaps, 16–18dp internal padding, 22dp card radius, pill weather and dock. Tap targets 44–48dp independently of the drawn icon. Vertical scroll accommodates short devices and enlarged text.                                                                          |
| Components  | Calendar tile; pill weather; paired same-height KPI cards; two-row priorities with real checkboxes; project progress; notification and profile circles; 74dp dock with a 70dp sphere rising above its center.                                                                                       |
| Atmosphere  | Reuse the existing clean snowy pine forest photo, cover-fit behind a stable screen. Dark scrim increases toward the bottom. Text panels are about 96% opaque. Blue halo is concentrated on the orb/curve; no full-screen blur/particles.                                                            |
| Interaction | All links navigate to native routes. My Day opens planner; task checkbox queues/persists eligible edits; project opens detail. Orb opens text/voice assistant without starting microphone. Press states, safe areas, reduced motion and background animation suspension are required.               |

## Metrics and faithful differences

All screenshot numbers and project labels are samples. Release builds use authorized backend values. The isolated development preview is explicitly labelled and is unavailable in production builds. Greeting uses the profile/planner timezone. Focus blocks are accepted task plan blocks; task totals use the same `due === today` rule as web; key goals are unfinished goals due today (the existing schema has no goal/task linkage). Project progress reuses `projectProgress`. Featured project is the first accessible active personal/internal project by stable UUID ordering. Mini-bars show those projects’ real completion percentages. My Day curve is cumulative task completion at accepted focus-block checkpoints; no plan renders a neutral baseline with muted points.

## Visual acceptance

- [x] Capture authenticated standalone Android Home at 320, 360, 390 and 430dp, plus 360dp at 140% font.
- [x] Compare reference order, aligned card edges, greeting, forest depth and centered dock/orb.
- [x] Check wrapping temporary task titles, genuine zero-project/goal/plan states, offline restart and final-card reachability.
- [x] Verify all four dock destinations remain visible at each width and enlarged font; Project Progress remains reachable above the dock.
- [x] Keep actual user data, OS status bar, safe areas and accessible scaling as documented differences.

## Reference comparison — signed Android release

| Area                | Observed result and deliberate native difference                                                                                                                                                                                   |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Structure           | Header/greeting, My Day, equal KPI pair, Priorities and Project Progress retain the reference order and shared edges. Short screens scroll instead of compressing text and controls.                                               |
| Type and greeting   | Manrope light greeting and semibold/bold emphasis preserve the hierarchy. The real timezone/date determines the greeting; 140% text wraps and expands cards. The weather pill moves below the greeting on narrow/enlarged layouts. |
| Cards               | Consistent navy surfaces, fine blue borders, 22dp corners and 16–18dp internal padding keep the forest behind text subdued. Actual empty states replace the screenshot's sample project and goal counts.                           |
| Curves and progress | Native SVGs replace the render's illustrated graphics. No approved plan produces a neutral, muted daily curve; bars/progress use authorized records rather than copied sample values.                                              |
| Navigation          | Fixed rounded dock has four named destinations and a centered raised cyan orb. Full scroll clearance keeps Project Progress and its action accessible. Android provides the real system status/gesture bars.                       |
| Atmosphere          | A clean existing snowy pine asset preserves the forest identity; it is not the marketing render or a baked screenshot. Its branch arrangement differs from the supplied render.                                                    |
| Motion              | Reduced-motion/foreground guards were reviewed for the orb; captures were made with Android animation scale disabled. Physical-device animation performance remains an acceptance item.                                            |

Local screenshots and layout results are in ignored `artifacts/phase07-native/release-home-*.png` and `release-width-checks.json`. Device keyboard interaction was exercised during login and typed assistant use. Unavailable-weather messaging and long profile-name behavior are implemented; no weather outage or production profile rename was forced for screenshots.
