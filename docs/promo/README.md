# Promo material

Taken on a real Steam Deck with Spindeck Plus 1.5.0 (the roulette scene with a development build of it). Game art belongs to its publishers.

| File | Size | For |
|---|---|---|
| [hero.png](hero.png) | 1920×1080 | README, articles, video thumbnails |
| [social.png](social.png) | 1280×640 | Link previews; GitHub's social preview (Settings → General) |
| [square.png](square.png) | 1080×1080 | Instagram, Mastodon, Bluesky, Discord |
| [demo.mp4](demo.mp4) | 1280×800, 13 s | Reddit, X, YouTube |
| [../demo.gif](../demo.gif) | 600×375, 13 s | README, forums |
| [../screenshots](../screenshots) | 1280×800 | Anywhere |

To remake the three PNGs after replacing a screenshot:

```bash
npm ci --prefix devtools/mock
node devtools/promo/render.mjs
```

## Ready-to-use text

**One line**

> Spindeck Plus: a rotary-wheel home screen for Steam Deck. Rub the trackpad in a circle and feel every game click by.

**Short post** (with square.png or demo.mp4)

> Your Steam Deck library, on a wheel.
>
> Spindeck Plus replaces the home screen with a dial you spin by rubbing the trackpad, with a haptic click for every game. Can't decide what to play? Press Ⓨ and let the roulette pick.
>
> Free and open source: https://github.com/mazillka/Spindeck-Plus

**Reddit** (with demo.mp4)

> **Title:** Spindeck Plus: a wheel home screen for Steam Deck that you spin with the trackpad
>
> Spindeck Plus is a Decky plugin that replaces the home screen with a rotary wheel of your games. You spin it by rubbing the trackpad in a circle, and it clicks with Steam's own haptics.
>
> - Put the wheel on either side, at the bottom or at the top
> - Playtime, last played, achievements and friends playing at a glance
> - Ⓨ spins a roulette that picks today's game
> - L1 / R1 can hold your favourites or any Steam collection
> - 10 languages
>
> It's a fork of justinca92's Spindeck, with more wheel positions, touch and launching games with Ⓐ. It's free, open source and has no telemetry. Steam's own home is one switch away. Built with AI assistance.
>
> It isn't in the Decky store: you install it from GitHub through Decky's developer mode. https://github.com/mazillka/Spindeck-Plus
