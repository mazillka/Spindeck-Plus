import { debug } from "./log";
// Wheel haptics, the same pulse DeckyHub uses (deckyhub-plugin src/haptics.ts): one
// long TriggerHapticPulse on both sides of the built-in controller, picked by feel on a
// Deck, where Steam's radial-menu "Tick" was too weak at any strength.
// Any error disables haptics for the session (no repeated exceptions).

declare const SteamClient: any;

/** Pulse length, microseconds. */
export const PULSE_US = 48000;
/** Fast turns (a step every few degrees) would otherwise blur into one buzz. */
const MIN_GAP_MS = 40;
/** Steam's controller types for the Deck's built-in controls. */
const DECK_TYPES = [4, 10];

let broken = false;
let last = 0;

function pulse() {
  if (broken) return;
  try {
    const builtIn = (window as any).ControllerStore?.GetControllers()?.find((c: any) => DECK_TYPES.includes(c.eControllerType));
    if (!builtIn) return;
    for (const side of [0, 1]) SteamClient.Input.TriggerHapticPulse(builtIn.nControllerIndex, side, PULSE_US, 0);
  } catch (e) {
    broken = true;
    debug("haptic", "disabled after error", e);
  }
}

/** One wheel haptic click, at most one per MIN_GAP_MS. */
export function wheelTick() {
  if (Date.now() - last < MIN_GAP_MS) return;
  last = Date.now();
  pulse();
}

/** Back-to-back pulses for `ms` (the view swap). Returns a function that stops it. */
const RUMBLE_STEP_MS = 60;
export function rumbleBoth(ms: number): () => void {
  const start = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const step = () => {
    if (Date.now() - start >= ms || broken) return;
    pulse();
    timer = setTimeout(step, RUMBLE_STEP_MS);
  };
  step();
  return () => clearTimeout(timer);
}
