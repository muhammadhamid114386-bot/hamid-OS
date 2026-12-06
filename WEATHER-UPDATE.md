# Weather imagery and layout fixes

The user's follow-up requested actual cinematic forest image changes, matching environmental colors, a daily briefing that does not cover charts, live weather on the Vercel site, and identical sidebar height on short/long pages.

## Delivered

- Six original 1536×1024 forest variations were created with the built-in image-generation tool using the approved forest as the edit reference: sunny, cloudy, rain, fog, storm and snow. Optimized desktop and 960px mobile WebPs live in `public/images/weather/`; exact prompts are recorded in `prompts.json`. The original moonlit forest remains the clear-night scene.
- Numeric weather mapping selects the actual image through `forest-scenes.ts`. `ForestBackground` uses responsive picture sources, decodes a replacement first and then crossfades. Only selected scenes load. Reduced motion skips the fade. No image-generation calls occur at runtime. Cold weather alone never selects snow.
- Weather-specific accents and dark glass tints retain the approved forest dashboard identity. The card hierarchy, chart data and navigation width/hover behavior are preserved.
- The daily briefing now occupies normal layout space below the greeting. Its reminders, forest markers, pie-chart card and bar-chart card have separate measured bounds. Dismissal still lasts for one opening.
- The desktop/tablet rail is fixed to the viewport, capped at 804px and reduced to fit short screens. Long Tasks pages scroll independently. If needed, the rail's own contents scroll inside its bounds. Mobile retains its bottom navigation.

## Live-weather root cause and fix

The supplied production endpoint, `https://hamid-os.vercel.app/api/weather/current`, returned HTTP 503 with an APP_ACCESS_PASSWORD setup error. The generic private integration guard had been applied to public city weather.

Weather now uses a public fixed-location guard option; Gemini/usage endpoints retain private access control and their production budget requirement. The WeatherAPI credential stays server-only. The route rejects arbitrary locations, caches validated observations through Next's data cache, throttles bursts and shares at least a minute of provider data even for refresh. Stale-cache and explicit-refresh requests perform blocking tag revalidation so an old result is not indefinitely reused. The browser displays refresh feedback and an explanatory cooldown rather than silently ignoring rapid refresh clicks.

Vercel still requires `WEATHER_API_KEY` in its server environment. GitHub's existing Vercel integration deploys pushes to main. Deployment and public endpoint results should be checked after rollout; a missing provider variable cannot be repaired by a client-side key or a hardcoded secret.

## Production configuration completed — December 6, 2026

After the local Vercel CLI account became available, the existing `hamid-os` project and linked GitHub repository were verified. The existing local weather credential was added to the project's Production environment as a Secret through stdin, without printing it or committing it. The existing production deployment was rebuilt and aliased back to `https://hamid-os.vercel.app/` successfully.

The public `/api/weather/current` endpoint then returned HTTP 200 with a non-stale Islamabad observation. A real production-browser check verified the Sunny condition selected the generated sunny forest, the weather details had no integration error, the mobile source selected `sunny-mobile.webp`, the briefing remained clear of the charts, and the sidebar height and position stayed unchanged on the long Tasks page and while scrolling. No browser runtime errors were observed. Evidence screenshots are in the ignored `artifacts/live-weather-*.png` files.

## Verification

- 18 unit tests passed, including public weather / locked private AI behavior with and without a production password.
- Production build, TypeScript and lint passed.
- Production-mode smoke test confirmed weather works before unlocking AI, and private AI remains locked.
- `test:forest` passed six image mappings, clear-night mapping, successful asset loads, briefing/chart/marker separation, sidebar height equality between Overview and long Tasks pages, fixed position while scrolling, and six viewport sizes.
- Existing `test:phase02` and `test:browser` passed speech fallbacks, local commands, task CRUD, approvals, weather fallbacks, navigation, atmosphere preferences and responsive checks.

The image files and prompt manifest are project assets. They depict a generated forest, not a real-time camera view of Islamabad.
