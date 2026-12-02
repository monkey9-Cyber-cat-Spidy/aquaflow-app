# AquaFlow splash video: generation prompt

Use with any text/image-to-video model (Veo, Kling, Runway Gen-4, Sora, Pika, Luma).
Attach `docs/brand/logo-mark.png` as the **end frame / image reference** if the tool supports it. That keeps the final logo identical to the app icon.

## Spec
- **Aspect:** 9:16 vertical, 1080×1920
- **Length:** 4–5 s (the app caps it at 6.5 s, and a tap skips it)
- **Audio:** none (it plays muted)
- **First and last frame:** solid navy `#0B2A55`, matching the native splash, so there is no flash on entry or exit
- **Export:** MP4 / H.264, under 3 MB, saved as `apps/mobile/assets/splash.mp4`

## Prompt

> A single drop of crystal-clear water falls in slow motion through a deep navy void (#0B2A55), lit by a soft cool-blue rim light. Inside the falling drop, a tiny miniature world is refracted: a calm river current swirling in a spiral. The drop does not splash. It stops mid-air and gently settles, while a slow horizontal wave rolls through its lower half like a tide inside glass, sky-blue (#7CC4FF) fading into bright white foam. Fine light caustics ripple across the dark background around it, like sunlight seen from underwater. The camera holds perfectly still and centred. In the final second the drop becomes a clean, glossy, stylised icon (a blue gradient droplet with a white wave across its lower half and one curved white highlight on the upper left), and it holds still at the centre of the frame on a plain navy background. Premium, minimal, calm and pure. Photoreal macro water physics turning into flat brand iconography. No text, no letters, no hands, no people, no glass, no bottles, no splash, no extra droplets, no camera shake.

## Negative prompt (if supported)
text, watermark, logo text, letters, people, hands, bottle, glass, splash, spray, multiple drops, busy background, camera shake, colour flicker, lens flare overload

## Shot breakdown (for tools with keyframes / multi-shot)
| Time | Frame |
|---|---|
| 0.0–0.4 s | Plain navy `#0B2A55`; caustic light slowly fades in |
| 0.4–2.2 s | Clear drop descends in slow motion from top centre; the spiral current is visible inside |
| 2.2–3.4 s | Drop settles at the centre; a sky-blue wave rolls through its lower half |
| 3.4–4.2 s | Drop resolves into the flat glossy AquaFlow mark; caustics fade out |
| 4.2–5.0 s | Mark holds still at the centre on plain navy (this matches the app's first frame) |

## Turning it on
In `apps/mobile/src/components/Splash.tsx`, set:
```ts
const SPLASH_VIDEO: number | null = require("../../assets/splash.mp4");
```
Then rebuild with EAS (`npx eas-cli build -p android --profile preview`).
