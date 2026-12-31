import {
  ButtonItem,
  DropdownItem,
  Focusable,
  Navigation,
  PanelSection,
  PanelSectionRow,
  SliderField,
  TextField,
  ToggleField,
  staticClasses,
} from "@decky/ui";
import { definePlugin, routerHook } from "@decky/api";
import { WheelPage } from "./WheelPage";
import { listCollections } from "./games";
import { requestWheelReset } from "./reset";
import { composeHangul } from "./hangul";
import { openHangulPad } from "./HangulPad";
import { useLang, detected, LangSetting, LANGS } from "./locale";
import { useT, Strings } from "./i18n";
import { HOME_ROUTE, installHomePatch, removeHomePatch } from "./homePatch";
import { PLUGIN_VERSION, REPO_URL } from "./links";
import { SafeBoundary, teardownAll } from "./safety";
import { focusFirstIn, sweepLeftovers } from "./steamDom";
import { checkNow, resetUpdateCheck, startUpdate, UpdateChannel, useUpdateCheck } from "./updater";
import { ReactNode, useEffect, useRef, useState } from "react";
import { ButtonText, IconLabel, Icons } from "./icons";
import {
  PadSide,
  SortMode,
  WheelPosition,
  WheelSettings,
  placement,
  initSettings,
  DEFAULTS,
  updateSettings,
  useSettings,
  useSettingsLoaded,
} from "./settings";

const ROUTE = "/spindeck-plus";

type Category = "personalize" | "library" | "display" | "controls" | "general";
/** Kept while Steam runs: reopening the panel lands on the page you were on. */
let lastCategory: Category | null = null;

/**
 * Text field that keeps its own state while you type (so the panel doesn't
 * re-render per keystroke) and saves after a short pause or on blur.
 * Korean can't come from Steam's keyboard here (it sends empty key events to
 * this window), so there is a separate Hangul keypad; loose jamo, if any
 * arrive, are composed.
 */
function DeferredTextField({ label, initial, onCommit }: { label: ReactNode; initial: string; onCommit: (v: string) => void }) {
  const [text, setText] = useState(initial);
  const latest = useRef(initial);
  const timer = useRef<any>(null);
  const commit = () => {
    clearTimeout(timer.current);
    timer.current = null;
    onCommit(latest.current);
  };
  // Panel closed mid-pause (no blur): save what was typed instead of dropping it.
  const commitRef = useRef(commit);
  commitRef.current = commit;
  useEffect(() => () => void (timer.current && commitRef.current()), []);
  return (
    <TextField
      label={label}
      value={text}
      onChange={(e) => {
        const v = composeHangul(e.target.value);
        latest.current = v;
        setText(v);
        clearTimeout(timer.current);
        timer.current = setTimeout(commit, 1200);
      }}
      onBlur={() => timer.current && commit()} // only what was typed: passing through must not save the default text
    />
  );
}

// Same order as Strings.colors.
const PRESETS = ["#66c0f4", "#a970ff", "#ff5fa2", "#ff4d4d", "#ff9f43", "#ffd166", "#3ddc84", "#2ee6c5", "#ffffff"];

function parseHex(c: string): [number, number, number] {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((c || "").trim());
  if (!m) return [102, 192, 244];
  const h = m[1].length === 3 ? m[1].split("").map((x) => x + x).join("") : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}
const toHex = (rgb: number[]) => "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

/**
 * One preset colour. A plain Focusable (not DialogButton, whose own styles hid
 * the selection ring): selected = white ring + ✓, focused = slightly larger.
 */
function Swatch({ hex, name, selected, onPick }: { hex: string; name: string; selected: boolean; onPick: () => void }) {
  const [focused, setFocused] = useState(false);
  const light = parseHex(hex).reduce((a, v, i) => a + v * [0.299, 0.587, 0.114][i], 0) > 170;
  return (
    <Focusable
      onActivate={onPick}
      onClick={onPick}
      onOKActionDescription={name}
      onGamepadFocus={() => setFocused(true)}
      onGamepadBlur={() => setFocused(false)}
      style={{
        width: 30,
        height: 30,
        borderRadius: 15,
        background: hex,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 16,
        fontWeight: 900,
        color: light ? "#111" : "#fff",
        boxShadow: selected ? "0 0 0 2px #0e141b, 0 0 0 4px #fff" : "0 0 0 1px #ffffff40",
        transform: focused ? "scale(1.18)" : "scale(1)",
        transition: "transform 120ms",
        outline: focused ? "2px solid #ffffffaa" : "none",
        outlineOffset: selected ? 5 : 2,
      }}
    >
      {selected ? "✓" : ""}
    </Focusable>
  );
}

/** Accent colour: preset swatches with a live preview. */
function AccentPicker({ value, onChange, t }: { value: string; onChange: (hex: string) => void; t: Strings }) {
  const rgb = parseHex(value);
  const hex = toHex(rgb);
  return (
    <>
      <PanelSectionRow>
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, padding: "4px 0" }}>
          <span style={{ width: 28, height: 28, borderRadius: 8, background: hex, boxShadow: "0 0 0 2px #ffffff40" }} />
          <span>{t.accent}</span>
          <span style={{ marginLeft: "auto", opacity: 0.6, fontFamily: "monospace" }}>{hex.toUpperCase()}</span>
        </div>
      </PanelSectionRow>
      <PanelSectionRow>
        <Focusable flow-children="row" style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "6px 2px" }}>
          {PRESETS.map((p, i) => (
            <Swatch key={p} hex={p} name={t.colors[i]} selected={p === hex} onPick={() => onChange(p)} />
          ))}
        </Focusable>
      </PanelSectionRow>
    </>
  );
}

/** Open a web page in Steam's browser and close the side menu. */
function openExternal(url: string) {
  try {
    Navigation.CloseSideMenus();
    Navigation.NavigateToExternalWeb(url);
  } catch {
    /* ignore */
  }
}

function QuickAccessPanel() {
  const s = useSettings();
  const loaded = useSettingsLoaded(); // remount the fields once saved values arrive
  const [padRev, setPadRev] = useState(0); // …and after the Hangul keypad edits them
  const t = useT();
  const korean = useLang() === "ko"; // Hangul keypad buttons only for a Korean Steam UI
  const sideLayout = placement(s.layout, false).layout === "side"; // side or opposite edge (or a value this build doesn't know)
  // A short main screen with one row per group (most-used first, with its current
  // value), each opening its own page. Options that only matter because of
  // another one sit indented right under it.
  const [cat, setCat] = useState<Category | null>(lastCategory);
  const box = useRef<HTMLDivElement>(null);
  const from = useRef<Category | null | undefined>(undefined); // set once you've moved between pages
  const open = (next: Category | null) => {
    from.current = cat;
    lastCategory = next;
    setCat(next);
  };
  const back = () => open(null);
  // The focused button just went away: focus Back, or the row you came from.
  useEffect(() => {
    if (from.current === undefined) return;
    focusFirstIn(box.current?.querySelector(cat ? "[data-back]" : `[data-cat="${from.current}"]`));
  }, [cat]);
  const update = useUpdateCheck();
  const sortNames: Record<SortMode, string> = { recent: t.recent, alpha: t.alpha, playtime: t.byPlaytime };
  const layoutNames: Record<WheelPosition, string> = { side: t.layoutSide, opposite: t.layoutOpposite, bottom: t.layoutBottom, center: t.layoutCenter, top: t.layoutTop };
  const mainView = viewOptions(t, false).find((o) => o.data === s.baseView)?.label ?? t.installed;
  const categories: [Category, () => ReactNode, string, string][] = [
    ["personalize", Icons.text, t.personalize, s.ownerText ?? t.defaultOwner],
    ["library", Icons.library, t.library, `${mainView} · ${sortNames[s.sortMode]}`],
    ["display", Icons.layout, t.display, layoutNames[s.layout] ?? t.layoutSide],
    ["controls", Icons.trackpad, t.controls, `${t.pad}: ${s.rotatePad === "right" ? t.right : t.left}`],
    ["general", Icons.language, t.general, update.kind === "available" ? t.updateTo(update.info.version) : `v${PLUGIN_VERSION}`],
  ];
  const page = (
    <>
      {!cat && (
        <>
          <PanelSection>
            <PanelSectionRow>
              <ToggleField
                icon={<Icons.wheel />}
                label={t.homeToggle}
                description={t.homeToggleDesc}
                checked={s.homeEnabled}
                onChange={(v) => updateSettings({ homeEnabled: v })}
              />
            </PanelSectionRow>
            <PanelSectionRow>
              <ButtonItem
                layout="below"
                onClick={() => {
                  Navigation.CloseSideMenus();
                  Navigation.Navigate(s.homeEnabled ? HOME_ROUTE : ROUTE);
                }}
              >
                <IconLabel icon={Icons.open}>{t.openWheel}</IconLabel>
              </ButtonItem>
            </PanelSectionRow>
          </PanelSection>
          <PanelSection>
            {categories.map(([id, Icon, title, summary]) => (
              <PanelSectionRow key={id}>
                <div data-cat={id}>
                  <ButtonItem layout="below" description={summary} onClick={() => open(id)}>
                    <IconLabel icon={Icon}>{title}</IconLabel>
                  </ButtonItem>
                </div>
              </PanelSectionRow>
            ))}
          </PanelSection>
        </>
      )}
      {cat && (
        <PanelSection>
          <PanelSectionRow>
            <div data-back="">
              <ButtonItem layout="below" onClick={back}>
                <IconLabel icon={Icons.back}>{t.back}</IconLabel>
              </ButtonItem>
            </div>
          </PanelSectionRow>
        </PanelSection>
      )}

      {cat === "personalize" && (
        <PanelSection title={t.personalize}>
          <PanelSectionRow>
            <DeferredTextField key={`${loaded}-${padRev}-${t.language}`} label={<IconLabel icon={Icons.text}>{t.ownerLabel}</IconLabel>} initial={s.ownerText ?? t.defaultOwner} onCommit={(v) => updateSettings({ ownerText: v })} />
          </PanelSectionRow>
          {korean && (
            <PanelSectionRow>
              <ButtonItem
                layout="below"
                description={t.hangulDesc}
                onClick={() => openHangulPad(t.ownerLabel, s.ownerText ?? t.defaultOwner, (v) => { updateSettings({ ownerText: v }); setPadRev((r) => r + 1); })}
              >
                <IconLabel icon={Icons.hangul}>{t.hangulFor(t.ownerLabel)}</IconLabel>
              </ButtonItem>
            </PanelSectionRow>
          )}
          <PanelSectionRow>
            <DeferredTextField key={`${loaded}-${padRev}`} label={<IconLabel icon={Icons.subtitle}>{t.subLabel}</IconLabel>} initial={s.subtitleText} onCommit={(v) => updateSettings({ subtitleText: v })} />
          </PanelSectionRow>
          {korean && (
            <PanelSectionRow>
              <ButtonItem
                layout="below"
                onClick={() => openHangulPad(t.subTitle, s.subtitleText, (v) => { updateSettings({ subtitleText: v }); setPadRev((r) => r + 1); })}
              >
                <IconLabel icon={Icons.hangul}>{t.hangulFor(t.subTitle)}</IconLabel>
              </ButtonItem>
            </PanelSectionRow>
          )}
          <AccentPicker t={t} value={s.accentColor} onChange={(v) => updateSettings({ accentColor: v })} />
        </PanelSection>
      )}

      {cat === "library" && (
        <PanelSection title={t.library}>
          <PanelSectionRow>
            <DropdownItem
              layout="below"
              icon={<Icons.library />}
              label={t.view}
              bottomSeparator="none"
              rgOptions={viewOptions(t, false)}
              selectedOption={viewOptions(t, false).some((o) => o.data === s.baseView) ? s.baseView : "base:installed"}
              onChange={(o) => updateSettings({ baseView: o.data as string })}
            />
          </PanelSectionRow>
          <PanelSectionRow>
            <DropdownItem
              layout="below"
              icon={<Icons.sort />}
              label={t.sort}
              indentLevel={1}
              rgOptions={[
                { data: "recent", label: t.recent },
                { data: "alpha", label: t.alpha },
                { data: "playtime", label: t.byPlaytime },
              ]}
              selectedOption={s.sortMode}
              onChange={(o) => updateSettings({ sortMode: o.data as SortMode })}
            />
          </PanelSectionRow>
          <ShelfPicker t={t} s={s} />
        </PanelSection>
      )}

      {cat === "display" && (
        <PanelSection title={t.display}>
          <PanelSectionRow>
            <DropdownItem
              layout="below"
              icon={<Icons.layout />}
              label={t.layout}
              description={t.layoutDesc}
              rgOptions={[
                { data: "side", label: t.layoutSide },
                { data: "opposite", label: t.layoutOpposite },
                { data: "bottom", label: t.layoutBottom },
                { data: "center", label: t.layoutCenter },
                { data: "top", label: t.layoutTop },
              ]}
              selectedOption={sideLayout ? (s.layout === "opposite" ? "opposite" : "side") : s.layout}
              onChange={(o) => updateSettings({ layout: o.data as WheelPosition, wheelXPct: -1 })}
            />
          </PanelSectionRow>
          {/* Bottom / top: where the wheel's centre sits, left edge (0) to right edge (100).
              Picking a position or a trackpad puts it back in the trackpad's corner. */}
          {(s.layout === "bottom" || s.layout === "top") && (
            <PanelSectionRow>
              <SliderField
                icon={<Icons.layout />}
                label={t.wheelX}
                description={t.wheelXDesc}
                indentLevel={1}
                min={0}
                max={100}
                step={5}
                value={Math.round(placement(s.layout, s.rotatePad === "left", s.wheelXPct).wheelX * 100)}
                showValue
                onChange={(v) => updateSettings({ wheelXPct: v })}
              />
            </PanelSectionRow>
          )}
          <PanelSectionRow>
            <SliderField icon={<Icons.size />} label={t.wheelSize} description={t.pctOfWidth} min={30} max={60} step={2} value={s.wheelSizePct} showValue onChange={(v) => updateSettings({ wheelSizePct: v })} />
          </PanelSectionRow>
          <PanelSectionRow>
            <SliderField icon={<Icons.visible />} label={t.visible} min={5} max={15} step={2} value={s.visibleCount} showValue onChange={(v) => updateSettings({ visibleCount: v })} />
          </PanelSectionRow>
          <PanelSectionRow>
            <SliderField
              icon={<Icons.capsule />}
              label={t.capsuleSize}
              description={t.defaultIs(Math.round(DEFAULTS.capsuleScale * 100))}
              min={60}
              max={160}
              step={10}
              value={Math.round(s.capsuleScale * 100)}
              showValue
              onChange={(v) => updateSettings({ capsuleScale: v / 100 })}
            />
          </PanelSectionRow>
          <PanelSectionRow>
            <SliderField
              icon={<Icons.textSize />}
              label={t.textSize}
              description={t.defaultIs(Math.round(DEFAULTS.textScale * 100))}
              min={70}
              max={160}
              step={10}
              value={Math.round(s.textScale * 100)}
              showValue
              onChange={(v) => updateSettings({ textScale: v / 100 })}
            />
          </PanelSectionRow>
          <PanelSectionRow>
            <SliderField icon={<Icons.hero />} label={t.heroSize} description={t.pctOfWidth} min={40} max={150} step={5} value={s.heroScale} showValue onChange={(v) => updateSettings({ heroScale: v })} />
          </PanelSectionRow>
          {sideLayout && (
            <PanelSectionRow>
              <ToggleField icon={<Icons.history />} label={t.heroV130} description={t.heroV130Desc} indentLevel={1} checked={s.heroV130} onChange={(v) => updateSettings({ heroV130: v })} />
            </PanelSectionRow>
          )}
        </PanelSection>
      )}

      {cat === "controls" && (
        <PanelSection title={t.controls}>
          <PanelSectionRow>
            <DropdownItem
              layout="below"
              icon={<Icons.trackpad />}
              label={t.pad}
              rgOptions={[
                { data: "left", label: t.left },
                { data: "right", label: t.right },
              ]}
              selectedOption={s.rotatePad}
              onChange={(o) => updateSettings({ rotatePad: o.data as PadSide, wheelXPct: -1 })}
            />
          </PanelSectionRow>
          <PanelSectionRow>
            <ToggleField icon={<Icons.circle />} label={t.circle} description={t.circleDesc} indentLevel={1} checked={s.rawPadApi} onChange={(v) => updateSettings({ rawPadApi: v })} />
          </PanelSectionRow>
          <PanelSectionRow>
            <ToggleField icon={<Icons.aButton />} label={<ButtonText text={t.aLaunches} />} description={<ButtonText text={t.aLaunchesDesc} />} checked={s.aLaunches} onChange={(v) => updateSettings({ aLaunches: v })} />
          </PanelSectionRow>
        </PanelSection>
      )}

      {cat === "controls" && (
        <PanelSection title={t.feedback}>
          <PanelSectionRow>
            <ToggleField icon={<Icons.haptic />} label={t.haptic} description={t.hapticDesc} checked={s.hapticEnabled} onChange={(v) => updateSettings({ hapticEnabled: v })} />
          </PanelSectionRow>
          {s.hapticEnabled && (
            <PanelSectionRow>
              <ToggleField
                icon={<Icons.deck />}
                label={t.deckOnlyHaptics}
                description={t.deckOnlyHapticsDesc}
                indentLevel={1}
                checked={s.deckOnlyHaptics}
                onChange={(v) => updateSettings({ deckOnlyHaptics: v })}
              />
            </PanelSectionRow>
          )}
          <PanelSectionRow>
            <ToggleField icon={<Icons.sound />} label={t.sound} description={t.soundDesc} checked={s.soundEnabled} onChange={(v) => updateSettings({ soundEnabled: v })} />
          </PanelSectionRow>
        </PanelSection>
      )}

      {cat === "general" && (
        <PanelSection title={t.general}>
          <PanelSectionRow>
            <DropdownItem
              layout="below"
              icon={<Icons.language />}
              label={t.language === "Language" ? "Language" : `${t.language} / Language`}
              description={(s.language ?? "auto") === "auto" ? `${detected.raw} (${detected.source})` : undefined}
              rgOptions={[{ data: "auto", label: t.langAuto }, ...LANGS.map((l) => ({ data: l.lang, label: l.name }))]}
              selectedOption={s.language ?? "auto"}
              onChange={(o) => updateSettings({ language: o.data as LangSetting })}
            />
          </PanelSectionRow>
          <UpdateRow t={t} />
          <PanelSectionRow>
            <ButtonItem layout="below" description={t.reloadDesc} onClick={() => requestWheelReset()}>
              <IconLabel icon={Icons.reload}>{t.reload}</IconLabel>
            </ButtonItem>
          </PanelSectionRow>
        </PanelSection>
      )}

      {cat === "general" && (
        <PanelSection title={t.about}>
          <PanelSectionRow>
            <ButtonItem layout="below" onClick={() => openExternal(REPO_URL)}>
              <IconLabel icon={Icons.github}>{t.sourceAndUpdates}</IconLabel>
            </ButtonItem>
          </PanelSectionRow>
          <PanelSectionRow>
            <div style={{ padding: "6px 0 2px", fontSize: 12, lineHeight: 1.6, color: "#8b929a", textAlign: "center" }}>
              <div>Spindeck Plus v{PLUGIN_VERSION}</div>
              {s.odometerTurns >= 1 && <div>{t.odometer(Math.floor(s.odometerTurns).toLocaleString())}</div>}
            </div>
          </PanelSectionRow>
        </PanelSection>
      )}
    </>
  );
  // Ⓑ on a page goes back to the main screen instead of leaving the plugin.
  return (
    <div ref={box} data-spindeck-panel="">
      {cat ? (
        <Focusable
          onCancelButton={(e: any) => {
            e?.stopPropagation?.();
            e?.preventDefault?.();
            back();
          }}
          onCancelActionDescription={t.back}
        >
          {page}
        </Focusable>
      ) : (
        page
      )}
    </div>
  );
}

/** Views a wheel slot can show: installed games, whole library, ★ Favorites and every Steam collection. */
function viewOptions(t: Strings, withNone: boolean) {
  return [
    ...(withNone ? [{ data: "", label: t.slotNone }] : []),
    { data: "base:installed", label: t.installed },
    { data: "base:all", label: t.all },
    ...listCollections().map((c) => ({ data: c.id, label: `${c.id === "favorite" ? "★ " : ""}${c.name} (${c.count})` })),
  ];
}

/** L1 / R1: each opens one view the user picks (a collection or a library view), with its own sort. */
function ShelfPicker({ t, s }: { t: Strings; s: WheelSettings }) {
  const options = viewOptions(t, true);
  const sorts = [
    { data: "recent", label: t.recent },
    { data: "alpha", label: t.alpha },
    { data: "playtime", label: t.byPlaytime },
  ];
  const slot = (label: string, view: string, sort: SortMode, set: (p: Partial<WheelSettings>) => void, viewKey: "l1View" | "r1View", sortKey: "l1Sort" | "r1Sort") => (
    <>
      <PanelSectionRow>
        <DropdownItem
          layout="below"
          icon={<Icons.bumper />}
          label={label}
          bottomSeparator={view ? "none" : "standard"}
          rgOptions={options}
          selectedOption={options.some((o) => o.data === view) ? view : ""}
          onChange={(o) => set({ [viewKey]: o.data as string })}
        />
      </PanelSectionRow>
      {view && (
        <PanelSectionRow>
          <DropdownItem layout="below" icon={<Icons.sort />} label={t.sort} indentLevel={1} rgOptions={sorts} selectedOption={sort} onChange={(o) => set({ [sortKey]: o.data as SortMode })} />
        </PanelSectionRow>
      )}
    </>
  );
  return (
    <>
      {slot("L1", s.l1View, s.l1Sort, updateSettings, "l1View", "l1Sort")}
      {slot("R1", s.r1View, s.r1Sort, updateSettings, "r1View", "r1Sort")}
      {(s.l1View || s.r1View) && (
        <PanelSectionRow>
          <ToggleField icon={<Icons.animation />} label={t.viewAnim} description={t.viewAnimDesc} checked={s.viewAnim} onChange={(v) => updateSettings({ viewAnim: v })} />
        </PanelSectionRow>
      )}
    </>
  );
}

export default definePlugin(() => {
  initSettings();
  routerHook.addRoute(
    ROUTE,
    () => (
      <SafeBoundary fallback={<div style={{ padding: 48, color: "#ccc" }}>Spindeck Plus: something went wrong.</div>}>
        <WheelPage mode="page" />
      </SafeBoundary>
    ),
    { exact: true },
  );

  installHomePatch();
  return {
    name: "Spindeck Plus",
    titleView: <div className={staticClasses.Title}>Spindeck Plus</div>,
    content: (
      <SafeBoundary fallback={<div style={{ padding: 16, color: "#ccc" }}>Spindeck Plus: settings failed to load.</div>}>
        <QuickAccessPanel />
      </SafeBoundary>
    ),
    icon: <Icons.wheel />,
    onDismount() {
      routerHook.removeRoute(ROUTE);
      removeHomePatch();
      // Don't rely on React running every cleanup: undo everything now
      // (keyboard action set, bar styles, hidden row) and sweep any leftovers.
      teardownAll();
      sweepLeftovers();
    },
  };
});

/** "Check for updates" (only when pressed), then "Update to vX" if GitHub has a newer release. */
function UpdateRow({ t }: { t: Strings }) {
  const s = useSettings();
  const st = useUpdateCheck();
  const [failed, setFailed] = useState(false);
  const status =
    st.kind === "latest" ? t.upToDate(st.version) : st.kind === "available" ? t.updateAvailable(st.info.version, PLUGIN_VERSION) : st.kind === "error" ? t.updateError : t.checkUpdatesDesc;
  return (
    <>
      <PanelSectionRow>
        <DropdownItem
          layout="below"
          icon={<Icons.channel />}
          label={t.updateChannel}
          description={t.updateChannelDesc}
          rgOptions={[
            { data: "stable", label: t.channelStable },
            { data: "prerelease", label: t.channelPre },
          ]}
          selectedOption={s.updateChannel}
          onChange={(o) => {
            updateSettings({ updateChannel: o.data as UpdateChannel });
            setFailed(false);
            resetUpdateCheck();
          }}
        />
      </PanelSectionRow>
      <PanelSectionRow>
        <ButtonItem layout="below" description={status} disabled={st.kind === "checking"} onClick={() => void checkNow(s.updateChannel)}>
          <IconLabel icon={Icons.update}>{st.kind === "checking" ? t.checkingUpdates : t.checkUpdates}</IconLabel>
        </ButtonItem>
      </PanelSectionRow>
      {st.kind === "available" && (
        <PanelSectionRow>
          <ButtonItem layout="below" description={failed ? t.updateManual : t.updateDesc} onClick={async () => setFailed(!(await startUpdate(st.info)))}>
            <IconLabel icon={Icons.download}>{t.updateTo(st.info.version)}</IconLabel>
          </ButtonItem>
        </PanelSectionRow>
      )}
    </>
  );
}
