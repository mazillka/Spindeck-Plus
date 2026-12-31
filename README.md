<p align="center"><img src="docs/promo/hero.png" alt="Spindeck Plus: your library, on a wheel" width="100%"></p>

<h1 align="center">Spindeck Plus</h1>

<p align="center"><b>A rotary-wheel game launcher that replaces the Steam Deck home screen.</b><br>Rub the trackpad in a circle and feel every game click by.</p>

<p align="center">
<a href="https://github.com/mazillka/Spindeck-Plus/releases/latest"><img src="https://img.shields.io/github/v/release/mazillka/Spindeck-Plus?color=66c0f4" alt="Latest release"></a>
<a href="https://github.com/mazillka/Spindeck-Plus/releases"><img src="https://img.shields.io/github/downloads/mazillka/Spindeck-Plus/total?color=66c0f4" alt="Downloads"></a>
<a href="https://github.com/mazillka/Spindeck-Plus/actions/workflows/ci.yml"><img src="https://github.com/mazillka/Spindeck-Plus/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
<a href="LICENSE"><img src="https://img.shields.io/github/license/mazillka/Spindeck-Plus" alt="BSD-3-Clause license"></a>
</p>

<p align="center"><a href="#install">Install</a> · <a href="#features">Features</a> · <a href="#controls">Controls</a> · <a href="#questions">Questions</a> · <a href="RELEASE_NOTES.md">Release notes</a></p>

<p align="center"><img src="docs/demo.gif" alt="Spinning the wheel at the side, the bottom and the top of the screen, then the roulette picking today's game" width="800"></p>

## Features

- **Wheel home screen.** Your games sit on a dial, with the selected game's art behind it. A [Decky Loader](https://decky.xyz) plugin: Steam's own home is one switch away.
- **Trackpad circles.** Rub the trackpad to spin the wheel. It clicks with a firm haptic pulse. The D-pad and touch work too, with the same tick.
- **Game info at a glance.** Playtime, when you last played, achievements, and how many friends are playing it right now.
- **Today's game.** Can't decide? Press Ⓨ and a roulette picks one for you. Press it again to stop it on the spot.
- **More than one list.** The main wheel, L1 and R1 can each show installed games, the whole library, ★ Favorites or any Steam collection, each with its own sort.
- **Your own look.** Put your own text in the corner, pick an accent colour, and set the size of the wheel, the art and the titles.
- **Finding your way.** In A–Z sort of the whole library, a big letter shows where you are while you spin fast.
- **Dial odometer.** Counts every turn you've ever spun, with a few milestones along the way.
- **10 languages.** English, 한국어, Deutsch, Français, Español, Português (Brasil), Русский, Українська, 日本語 and 简体中文, following Steam's language.

### Put the wheel where you like it

| Side | Opposite side |
|:---:|:---:|
| ![The wheel on the left edge](docs/screenshots/side.jpg) | ![The wheel on the right edge](docs/screenshots/opposite-side.jpg) |
| **Bottom** | **Top** |
| ![The wheel rising from the bottom centre](docs/screenshots/bottom.jpg) | ![The wheel hanging from the top](docs/screenshots/top.jpg) |

At the bottom and the top, **Wheel centre** slides the wheel anywhere from the left edge to the right.

### Everything is set in Quick Access

The panel opens on a short main screen: the home switch and one row for each page (Personalize, Library, Display, Wheel controls, General). **Back** or Ⓑ returns to it.

<img src="docs/screenshots/settings.jpg" alt="The Spindeck Plus panel in Quick Access: home switch, corner text and accent colour" width="640">

## Install

You need [Decky Loader](https://decky.xyz). Spindeck Plus isn't in the Decky store: it installs from this repository's releases.

1. In game mode, open Quick Access (…) → Decky → ⚙️ → **General**, and turn on **Developer mode**.
2. Open the **Developer** tab and choose **Install Plugin from URL**. Paste the link to `spindeckplus-x.y.z.zip` from the [latest release](https://github.com/mazillka/Spindeck-Plus/releases/latest). If you already downloaded the zip on the Deck, choose **Install Plugin from ZIP** instead.
3. The wheel replaces the home screen right away. Settings are in Quick Access (…) → Spindeck Plus.

> [!IMPORTANT]
> **Coming from the original Spindeck?** Turn it off or uninstall it: both replace the home screen. Spindeck Plus is a separate plugin, so your Spindeck settings don't carry over.

### Updates

Press **Check for updates** on the panel's **General** page. If there's a new version, Decky asks you to confirm, and your settings are kept. Set **Update channel** to **Pre-release** to try versions early.

Installing a newer zip by hand works too, but Decky removes the old copy first, so **it resets your settings**.

## Controls

| Input | On the wheel |
|---|---|
| Trackpad circle (left by default) | Spin the wheel |
| D-pad ◀ ▶ | Previous / next game |
| Ⓐ | Open the game's page, or launch the game if you turn on **Ⓐ launches the game** |
| Ⓧ | Open the game's page, when Ⓐ launches games |
| Ⓨ | Today's game: start the roulette, or stop it |
| ≡ | Steam's game menu (Play, Properties, …) |
| L1 / R1 | The list you gave each one in the panel (off until you pick one) |
| D-pad ▲ | Search |
| D-pad ▼ | Steam's What's New, Friends and Recommended |
| Touch | Tap a game to select it; tap the selected one for Ⓐ |

From Steam's sections, ▲ at the top goes back to the wheel. Ⓑ jumps to the top, and Ⓑ again opens the Steam menu.

## Questions

<details><summary><b>How do I get Steam's home screen back?</b></summary>

Turn off **Use the wheel as Home** in the panel. Steam's home is back at once.
</details>

<details><summary><b>Does it change anything in Steam?</b></summary>

No. It never changes Steam's settings, controller layouts or files. Turning it off or uninstalling it restores everything immediately, and uninstalling also deletes its settings.
</details>

<details><summary><b>What if a Steam update breaks it?</b></summary>

It relies on Steam's internal UI, which isn't a public API, so an update can break it. When something it needs is missing, it shows Steam's own home instead of an error, until it's updated.
</details>

<details><summary><b>Does it go online?</b></summary>

Only when you press **Check for updates**, and then only to GitHub. There's no telemetry. Updates install only from this repository's releases, and Decky verifies them against GitHub's checksum. More in [SECURITY.md](SECURITY.md).
</details>

<details><summary><b>Why is there a separate Korean keypad?</b></summary>

Steam's on-screen keyboard can't type Korean in the Quick Access panel, so the panel has its own Hangul keypad.
</details>

<details><summary><b>Which devices was it tested on?</b></summary>

Steam Deck OLED and LCD, in game mode.
</details>

## How it differs from Spindeck

Spindeck Plus is a fork of [Spindeck by justinca92](https://github.com/justinca92/spindeck), who designed the wheel. Since Spindeck 1.4.1 it adds:

- wheel positions on the opposite side, at the bottom centre and at the top
- touch, and launching games with Ⓐ
- eight more languages, and a pre-release update channel
- vibration and the ≡ menu working again after Steam's December 2026 update

The [release notes](RELEASE_NOTES.md) have the full list.

## Feedback

Bug reports and ideas: [Issues](https://github.com/mazillka/Spindeck-Plus/issues). Security problems: [SECURITY.md](SECURITY.md).

## Building

```bash
bun build/build.ts        # offline build → dist/index.js (no npm install needed)
./scripts/package.sh      # → release/spindeckplus-<version>.zip
npm run typecheck         # strict TypeScript check with offline stubs
```

Pushing a tag `vX.Y.Z` (matching `package.json`) builds the zip and publishes a GitHub Release. To try UI changes without a Deck, see the [browser mock](devtools/mock/README.md); for tests, [tests/README.md](tests/README.md). Images for posts and articles are in [docs/promo](docs/promo/README.md).

## Credits and license

Built with AI assistance (Claude), and tested on real Steam Decks. [BSD-3-Clause](LICENSE). Not affiliated with Valve. Game art in the screenshots belongs to its publishers.
