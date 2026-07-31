import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { audioManifest, type Voice } from "./data/audioManifest";
import { t, type Locale } from "./i18n/translations";
import { canMark, nextBoardDraw } from "./features/bingo/game";
import { EasterEgg } from "./features/bingo/EasterEgg";
import {
  EASTER_EGGS,
  pickEasterEgg,
  type EasterEgg as EasterEggKind,
} from "./features/bingo/easterEggLogic";
import { audioScene } from "./features/audio/webAudio";
import {
  playBingoCelebration,
  preloadBingoCelebration,
  stopBingoCelebration,
} from "./features/audio/bingoCelebrationAudio";
import {
  createBoard,
  bingoLineKeys,
  shuffle,
  type LetterMode,
} from "./features/bingo/logic";
import styles from "./App.module.css";
import themeStyles from "./Theme.module.css";

type Theme = "orbital" | "mecha" | "crystal" | "dream";
type VictoryPhase = "charge" | "launch" | "reveal";
type VictoryOrigin = { x: number; y: number };
type Settings = {
  locale: Locale;
  theme: Theme;
  mode: LetterMode;
  voice: Voice;
  size: number;
  auto: boolean;
  interval: number;
  sound: boolean;
  effectsVolume: number;
  backgroundMusic: boolean;
};
const motion = "high";
const Ambient = lazy(() => import("./components/Ambient"));
const images: Record<Theme, () => Promise<{ default: string }>> = {
  orbital: () => import("./assets/generated/orbital-command.webp"),
  mecha: () => import("./assets/generated/mecha-circuit.webp"),
  crystal: () => import("./assets/generated/crystal-garden.webp"),
  dream: () => import("./assets/generated/dream-atelier.webp"),
};
const themes: Record<Theme, { name: string; marker: string }> = {
  orbital: { name: "Orbital Command", marker: "ORBITAL / 07" },
  mecha: { name: "Mecha Circuit", marker: "MODULE / 08" },
  crystal: { name: "Crystal Garden", marker: "GARDEN / 03" },
  dream: { name: "Dream Atelier", marker: "ATELIER / 04" },
};
const defaults: Settings = {
  locale: "en",
  theme: "orbital",
  mode: "upper",
  voice: "female",
  size: 4,
  auto: false,
  interval: 6,
  sound: true,
  effectsVolume: 1,
  backgroundMusic: false,
};
const stored = (): Settings => {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("letter-bingo-settings") ?? "{}",
    );
    if (!value || typeof value !== "object") return defaults;
    const input = value as Record<string, unknown>;
    return {
      ...defaults,
      locale:
        input.locale === "zh" || input.locale === "en" || input.locale === "ja"
          ? input.locale
          : defaults.locale,
      theme:
        input.theme === "orbital" ||
        input.theme === "mecha" ||
        input.theme === "crystal" ||
        input.theme === "dream"
          ? input.theme
          : defaults.theme,
      mode:
        input.mode === "upper" ||
        input.mode === "lower" ||
        input.mode === "mixed"
          ? input.mode
          : defaults.mode,
      voice:
        input.voice === "female" || input.voice === "male"
          ? input.voice
          : defaults.voice,
      size:
        input.size === 3 || input.size === 4 || input.size === 5
          ? input.size
          : defaults.size,
      auto: typeof input.auto === "boolean" ? input.auto : defaults.auto,
      interval:
        input.interval === 4 ||
        input.interval === 6 ||
        input.interval === 8 ||
        input.interval === 10
          ? input.interval
          : defaults.interval,
      sound: typeof input.sound === "boolean" ? input.sound : defaults.sound,
      effectsVolume:
        typeof input.effectsVolume === "number" &&
        input.effectsVolume >= 0 &&
        input.effectsVolume <= 1
          ? input.effectsVolume
          : defaults.effectsVolume,
      backgroundMusic: false,
    };
  } catch {
    return defaults;
  }
};
const musicPreference = (): boolean => {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("letter-bingo-settings") ?? "{}",
    );
    return Boolean(
      value &&
      typeof value === "object" &&
      (value as Record<string, unknown>).backgroundMusic === true,
    );
  } catch {
    return false;
  }
};

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => ({
    ...stored(),
    backgroundMusic: musicPreference(),
  }));
  const [background, setBackground] = useState("");
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [board, setBoard] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | undefined>(undefined);
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [mistakeIndex, setMistakeIndex] = useState<number>();
  const [bingo, setBingo] = useState(false);
  const [victory, setVictory] = useState<
    { index: number; phase: VictoryPhase } | undefined
  >(undefined);
  const [victoryOrigin, setVictoryOrigin] = useState<VictoryOrigin>();
  const [showBingoPage, setShowBingoPage] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [easterEgg, setEasterEgg] = useState<EasterEggKind | undefined>(
    undefined,
  );
  const [perfectStreak, setPerfectStreak] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const currentRef = useRef<string | undefined>(undefined);
  const drawing = useRef(false);
  const previousBingoRef = useRef(false);
  const celebrationLockedRef = useRef(false);
  const markedRef = useRef<Set<number>>(new Set());
  const celebratedLinesRef = useRef<Set<string>>(new Set());
  const boardCellsRef = useRef(new Map<number, HTMLButtonElement>());
  const perfectStreakRef = useRef(0);
  const roundHadMistakeRef = useRef(false);
  const lastEasterEggRef = useRef<EasterEggKind | undefined>(undefined);
  const copy = (key: Parameters<typeof t>[1]) => t(settings.locale, key);
  const drawn = history;
  const theme = themes[settings.theme];
  const update = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings((previous) => ({ ...previous, [key]: value }));
  useEffect(() => {
    localStorage.setItem("letter-bingo-settings", JSON.stringify(settings));
  }, [settings]);
  useEffect(() => {
    document.documentElement.dataset.motion = motion;
    return () => {
      delete document.documentElement.dataset.motion;
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [settings.theme]);
  useEffect(() => {
    const preview = new URLSearchParams(window.location.search).get(
      "previewReward",
    );
    if (!EASTER_EGGS.includes(preview as EasterEggKind)) return;
    setEasterEgg(preview as EasterEggKind);
    setPerfectStreak(3);
    setBingo(true);
    setShowBingoPage(true);
    setPlaying(true);
  }, []);
  useEffect(() => {
    if (mistakeIndex === undefined) return;
    const timer = window.setTimeout(() => setMistakeIndex(undefined), 620);
    return () => clearTimeout(timer);
  }, [mistakeIndex]);
  useEffect(() => {
    if (!victory || victory.phase !== "charge") return;
    const timer = window.setTimeout(
      () => setVictory((current) => current && { ...current, phase: "launch" }),
      700,
    );
    return () => clearTimeout(timer);
  }, [victory]);
  useEffect(() => {
    if (!victory || victory.phase !== "launch") return;
    const timer = window.setTimeout(
      () => setVictory((current) => current && { ...current, phase: "reveal" }),
      360,
    );
    return () => clearTimeout(timer);
  }, [victory]);
  useEffect(() => {
    if (!victory) return;
    const updateVictoryOrigin = () => {
      const cell = boardCellsRef.current.get(victory.index);
      if (!cell) return;
      const rect = cell.getBoundingClientRect();
      setVictoryOrigin({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
    };
    updateVictoryOrigin();
    window.addEventListener("resize", updateVictoryOrigin);
    return () => window.removeEventListener("resize", updateVictoryOrigin);
  }, [victory]);
  useEffect(() => {
    if (!victory || victory.phase !== "reveal") return;
    setBingo(true);
    const timer = window.setTimeout(() => setShowBingoPage(true), 5000);
    return () => clearTimeout(timer);
  }, [victory]);
  useEffect(() => {
    let active = true;
    setBackground("");
    images[settings.theme]().then(({ default: source }) => {
      if (active) setBackground(source);
    });
    return () => {
      active = false;
    };
  }, [settings.theme]);
  useEffect(
    () => () => {
      audio.current?.pause();
      stopBingoCelebration();
      audioScene.stop();
    },
    [],
  );
  const play = (letter?: string) => {
    if (!settings.sound || !letter) return;
    audio.current?.pause();
    audio.current = new Audio(
      audioManifest[letter.toUpperCase()][settings.voice],
    );
    audio.current.volume = settings.effectsVolume;
    audio.current.play().catch(() => undefined);
  };
  const draw = () => {
    if (paused || bingo || victory || drawing.current) return;
    drawing.current = true;
    const letter = nextBoardDraw(board, markedRef.current, currentRef.current);
    if (letter) {
      const previousCurrent = currentRef.current;
      currentRef.current = letter;
      if (previousCurrent)
        setHistory((previous) => [...previous, previousCurrent]);
      setCurrent(letter);
      play(letter);
      if (settings.sound)
        audioScene.feedback(settings.theme, settings.effectsVolume);
    }
    queueMicrotask(() => {
      drawing.current = false;
    });
  };
  const start = () => {
    if (!bingo) {
      perfectStreakRef.current = 0;
      setPerfectStreak(0);
    }
    roundHadMistakeRef.current = false;
    setEasterEgg(undefined);
    setVictory(undefined);
    setVictoryOrigin(undefined);
    setShowBingoPage(false);
    const nextBoard = createBoard(settings.size, settings.mode);
    const firstLetter = shuffle(nextBoard)[0];
    currentRef.current = firstLetter;
    previousBingoRef.current = false;
    celebrationLockedRef.current = false;
    stopBingoCelebration();
    preloadBingoCelebration();
    setBoard(nextBoard);
    setHistory([]);
    setCurrent(firstLetter);
    setMistakeIndex(undefined);
    markedRef.current = new Set();
    celebratedLinesRef.current = new Set();
    setMarked(markedRef.current);
    setBingo(false);
    setPaused(false);
    setPlaying(true);
    play(firstLetter);
    if (settings.sound)
      audioScene.feedback(settings.theme, settings.effectsVolume);
  };
  const continueGame = () => {
    setEasterEgg(undefined);
    setVictory(undefined);
    setVictoryOrigin(undefined);
    setShowBingoPage(false);
    celebrationLockedRef.current = false;
    roundHadMistakeRef.current = false;
    setMistakeIndex(undefined);
    setBingo(false);
    setPaused(false);
  };
  const returnToSettings = () => {
    audio.current?.pause();
    stopBingoCelebration();
    perfectStreakRef.current = 0;
    setPerfectStreak(0);
    setEasterEgg(undefined);
    setVictory(undefined);
    setVictoryOrigin(undefined);
    setShowBingoPage(false);
    setPlaying(false);
  };
  const settlePerfectRound = () => {
    if (roundHadMistakeRef.current) {
      perfectStreakRef.current = 0;
      setPerfectStreak(0);
      console.info("[LetterBingo] flawless Bingo streak reset after a wrong pick");
      return;
    }
    perfectStreakRef.current += 1;
    setPerfectStreak(perfectStreakRef.current);
    console.info(
      `[LetterBingo] flawless Bingo streak ${perfectStreakRef.current}/3`,
    );
    if (perfectStreakRef.current < 3) return;
    perfectStreakRef.current = 0;
    const nextEgg = pickEasterEgg(lastEasterEggRef.current);
    lastEasterEggRef.current = nextEgg;
    console.info(`[LetterBingo] Easter egg triggered: ${nextEgg}`);
    setEasterEgg(nextEgg);
  };
  useEffect(() => {
    const isFirstBingo =
      bingo && !previousBingoRef.current && !celebrationLockedRef.current;
    if (isFirstBingo) {
      celebrationLockedRef.current = true;
      if (settings.sound) void playBingoCelebration(settings.effectsVolume);
    }
    previousBingoRef.current = bingo;
  }, [bingo, settings.sound, settings.effectsVolume]);
  useEffect(() => {
    if (!playing || !settings.auto || paused || bingo || victory) {
      setCountdown(0);
      return;
    }
    setCountdown(settings.interval);
    const tick = window.setInterval(
      () =>
        setCountdown((value) => (value <= 1 ? settings.interval : value - 1)),
      1000,
    );
    const timer = window.setInterval(draw, settings.interval * 1000);
    return () => {
      clearInterval(tick);
      clearInterval(timer);
    };
  }, [
    playing,
    settings.auto,
    settings.interval,
    paused,
    bingo,
    victory,
    history,
    current,
  ]);
  const setMusic = (enabled: boolean) => {
    if (!enabled) {
      audioScene.stop();
      update("backgroundMusic", false);
      return;
    }
    update("backgroundMusic", true);
    void audioScene.start(settings.theme);
  };
  useEffect(() => {
    const input = document.querySelector<HTMLInputElement>(
      `input[aria-label="${copy("backgroundMusic")}"]`,
    );
    if (!input) return;
    input.disabled = false;
    const onClick = () => setMusic(!settings.backgroundMusic);
    input.addEventListener("click", onClick, true);
    return () => input.removeEventListener("click", onClick, true);
  }, [settings.locale, settings.backgroundMusic, settings.theme]);
  const mark = (index: number) => {
    if (paused || bingo || victory || markedRef.current.has(index)) return;
    if (!canMark(board[index], current, false)) {
      roundHadMistakeRef.current = true;
      setMistakeIndex(index);
      return;
    }
    const next = new Set(markedRef.current);
    next.add(index);
    markedRef.current = next;
    setMarked(next);
    const newLines = bingoLineKeys(next, settings.size).filter(
      (line) => !celebratedLinesRef.current.has(line),
    );
    if (newLines.length) {
      newLines.forEach((line) => celebratedLinesRef.current.add(line));
      settlePerfectRound();
      const cell = boardCellsRef.current.get(index);
      if (cell) {
        const rect = cell.getBoundingClientRect();
        setVictoryOrigin({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        });
      }
      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      setVictory({
        index,
        phase: reducedMotion ? "reveal" : "charge",
      });
      return;
    }
    if (settings.sound)
      audioScene.feedback(settings.theme, settings.effectsVolume);
  };
  const rootStyle = {
    "--theme-image": background ? `url(${background})` : "none",
  } as React.CSSProperties;
  const stage = (
    <Suspense fallback={null}>
      <div className={styles.canvas}>
        <Ambient theme={settings.theme} />
      </div>
    </Suspense>
  );
  if (!playing)
    return (
      <main
        className={`${styles.app} ${styles[settings.theme]}`}
        style={rootStyle}
      >
        {stage}
        <section className={styles.welcome}>
          <div className={styles.brand}>
            <span>{copy("kicker")}</span>
            <i />
            <b>{theme.marker}</b>
          </div>
          <div className={styles.hero}>
            <p>{copy("kicker")}</p>
            <h1>{copy("title")}</h1>
            <div className={styles.heroLine} />
            <span>{copy("subtitle")}</span>
          </div>
          <section className={styles.console} aria-label={copy("setup")}>
            <div className={styles.consoleHead}>
              <h2>{copy("setup")}</h2>
              <button
                className={styles.soundButton}
                onClick={() => update("sound", !settings.sound)}
                aria-pressed={settings.sound}
              >
                {copy("sound")}: {settings.sound ? copy("on") : copy("off")}
              </button>
            </div>
            <div className={styles.controls}>
              <label>
                {copy("language")}
                <select
                  value={settings.locale}
                  onChange={(event) =>
                    update("locale", event.target.value as Locale)
                  }
                >
                  <option value="en">English</option>
                  <option value="zh">{"\u7b80\u4f53\u4e2d\u6587"}</option>
                  <option value="ja">{"\u65e5\u672c\u8a9e"}</option>
                </select>
              </label>
              <label>
                {copy("theme")}
                <select
                  value={settings.theme}
                  onChange={(event) =>
                    update("theme", event.target.value as Theme)
                  }
                >
                  {Object.entries(themes).map(([key, value]) => (
                    <option key={key} value={key}>
                      {value.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {copy("letters")}
                <select
                  value={settings.mode}
                  onChange={(event) =>
                    update("mode", event.target.value as LetterMode)
                  }
                >
                  <option value="upper">{copy("upper")}</option>
                  <option value="lower">{copy("lower")}</option>
                  <option value="mixed">{copy("mixed")}</option>
                </select>
              </label>
              <label>
                {copy("voice")}
                <select
                  value={settings.voice}
                  onChange={(event) =>
                    update("voice", event.target.value as Voice)
                  }
                >
                  <option value="female">{copy("female")}</option>
                  <option value="male">{copy("male")}</option>
                </select>
              </label>
              <label>
                {copy("board")}
                <select
                  value={settings.size}
                  onChange={(event) =>
                    update("size", Number(event.target.value))
                  }
                >
                  {[3, 4, 5].map((size) => (
                    <option key={size} value={size}>
                      {size} {"\u00d7"} {size}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {copy("auto")}
                <input
                  type="checkbox"
                  checked={settings.auto}
                  onChange={(event) => update("auto", event.target.checked)}
                />
              </label>
              <label>
                {copy("effectsVolume")}
                <input
                  aria-label={copy("effectsVolume")}
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(settings.effectsVolume * 100)}
                  onChange={(event) =>
                    update("effectsVolume", Number(event.target.value) / 100)
                  }
                />
              </label>
              {settings.auto && (
                <label>
                  {copy("interval")}
                  <select
                    value={settings.interval}
                    onChange={(event) =>
                      update("interval", Number(event.target.value))
                    }
                  >
                    {[4, 6, 8, 10].map((seconds) => (
                      <option key={seconds} value={seconds}>
                        {seconds} {copy("seconds")}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                {copy("backgroundMusic")}
                <input
                  aria-label={copy("backgroundMusic")}
                  type="checkbox"
                  checked={settings.backgroundMusic}
                  disabled
                  onChange={() => undefined}
                />
              </label>
            </div>
            <p className={styles.unavailable} role="status">
              {copy("musicUnavailable")}
            </p>
            <div className={styles.actions}>
              <button className={styles.secondary} onClick={() => play("A")}>
                {copy("test")}
              </button>
              <button className={styles.primary} onClick={start}>
                {copy("start")}
              </button>
            </div>
          </section>
        </section>
      </main>
    );
  return (
    <main
      className={`${styles.app} ${styles[settings.theme]}`}
      style={rootStyle}
    >
      {stage}
      <header className={styles.gameHeader}>
        <button
          className={styles.textButton}
          onClick={returnToSettings}
        >
          {copy("back")}
        </button>
        <div>
          {theme.name}
          <small>{theme.marker}</small>
        </div>
        <button
          className={`${styles.textButton} ${styles.fullscreenButton}`}
          onClick={() => document.documentElement.requestFullscreen?.()}
        >
          {copy("fullscreen")}
        </button>
      </header>
      <section className={styles.game}>
        <aside className={styles.status}>
          <span>{copy("current")}</span>
          <strong aria-live="polite">{current ?? "-"}</strong>
          {settings.auto && <em>{countdown}s</em>}
          <div>
            <button onClick={() => play(current)} disabled={!current}>
              {copy("replay")}
            </button>
            <button onClick={draw} disabled={paused || bingo || Boolean(victory)}>
              {copy("draw")}
            </button>
            <button
              onClick={() => setPaused((value) => !value)}
              disabled={bingo || Boolean(victory)}
            >
              {paused ? copy("resume") : copy("pause")}
            </button>
          </div>
        </aside>
        <div
          className={styles.board}
          style={{ gridTemplateColumns: `repeat(${settings.size}, 1fr)` }}
          aria-label={copy("boardLabel")}
        >
          {board.map((letter, index) => (
            <button
              key={`${letter}-${index}`}
              ref={(element) => {
                if (element) boardCellsRef.current.set(index, element);
                else boardCellsRef.current.delete(index);
              }}
              className={`${marked.has(index) ? styles.marked : ""} ${victory?.index === index ? styles.victoryCell : ""} ${mistakeIndex === index ? styles.mistake : ""}`}
              data-victory-phase={victory?.index === index ? victory.phase : undefined}
              onClick={() => mark(index)}
              aria-pressed={marked.has(index)}
            >
              {letter}
            </button>
          ))}
        </div>
        <aside className={styles.history}>
          <span>{copy("history")}</span>
          <div>{drawn.length ? drawn.slice(-5).join(" / ") : "-"}</div>
        </aside>
      </section>
      {victory && !showBingoPage && (
        <button
          className={`${styles.victoryCinematic} ${styles[victory.phase]} ${victory.phase !== "charge" ? styles.rocketLaunched : ""}`}
          onClick={() => {
            if (victory.phase === "reveal") setShowBingoPage(true);
          }}
          aria-label={copy("bingoCelebration")}
          disabled={victory.phase !== "reveal"}
          data-bingo-cinematic
          data-phase={victory.phase}
        >
          {victoryOrigin && (
            <div
              className={styles.victoryOrigin}
              style={
                {
                  "--victory-x": `${victoryOrigin.x}px`,
                  "--victory-y": `${victoryOrigin.y}px`,
                } as React.CSSProperties
              }
              aria-hidden="true"
            >
              {[
                [0, 0],
                [window.innerWidth, 0],
                [0, window.innerHeight],
                [window.innerWidth, window.innerHeight],
              ].map(([x, y]) => {
                const deltaX = x - victoryOrigin.x;
                const deltaY = y - victoryOrigin.y;
                return (
                  <i
                    key={`${x}-${y}`}
                    className={styles.energyBeam}
                    style={
                      {
                        "--beam-angle": `${Math.atan2(deltaY, deltaX)}rad`,
                        "--beam-length": `${Math.hypot(deltaX, deltaY)}px`,
                      } as React.CSSProperties
                    }
                  />
                );
              })}
              <i className={styles.fireball} />
              <i className={styles.cinematicRocket} />
            </div>
          )}
          <strong>{copy("bingo")}</strong>
          <span>{copy("bingoCelebration")}</span>
        </button>
      )}
      {bingo && showBingoPage && (
        <div className={styles.bingo} role="dialog" aria-modal="true">
          {easterEgg && (
            <EasterEgg
              kind={easterEgg}
              locale={settings.locale}
              motion={motion}
              message={copy("perfectReward")}
              sign={copy("splendid")}
            />
          )}
          <span>{copy("bingo")}</span>
          <h2>{copy("bingo")}</h2>
          <p className={styles.streak} data-perfect-streak={perfectStreak}>
            {copy("streak")} {perfectStreak} / 3
          </p>
          <div>
            <button className={styles.secondary} onClick={continueGame}>
              {copy("continueGame")}
            </button>
            <button className={styles.primary} onClick={start}>
              {copy("restart")}
            </button>
            <button className={styles.secondary} onClick={returnToSettings}>
              {copy("returnToSettings")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
