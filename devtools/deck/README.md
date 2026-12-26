# Testing on a real Steam Deck

Decky Loader turns on Steam's debugger (port 8081) in Gaming Mode, so a computer on the same network can install a build and press the Deck's buttons. Node 24 is enough. Set `DECK` to the Deck's address (default `steamdeck:8081`) and keep its screen on.

| Command | What it does |
|---|---|
| `node devtools/deck/deploy.mjs [zip]` | Installs this checkout's build, or the zip you name, through Decky, and confirms its dialog. Settings are kept. |
| `node --test devtools/deck/deck.test.mjs` | Tests the installed plugin with the D-pad and buttons alone, in about a minute: the wheel as home, ◀ ▶, the roulette, the game page, Steam's ≡ menu, Steam's sections, the vibration call and every control in the panel. |

Disable the original Spindeck first: both replace the home screen, so both commands stop if it's on.

The tests launch no game and change no setting. They can't check the trackpad circle or how the vibration feels: try those by hand before a release.

`cdp.mjs` is the debugger client, shared with [deckyhub-plugin](https://github.com/mazillka/deckyhub-plugin/tree/main/devtools/deck).
