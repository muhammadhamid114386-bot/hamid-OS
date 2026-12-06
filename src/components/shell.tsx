"use client";
import { useEffect, useState, useRef, ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  House,
  CalendarCheck,
  CheckSquare,
  Layers,
  CalendarDays,
  ChartNoAxesColumn,
  Flag,
  Sparkles,
  Settings,
  Search,
  Bell,
  ChevronDown,
  CloudSun,
  Mic,
  Plus,
  X,
  Command,
  ArrowUpRight,
  Focus,
  Pause,
  Play,
  RotateCcw,
  Check,
  Menu,
  CloudRain,
  CloudFog,
  Cloud,
  Trees,
  AudioLines,
  Users,
  Quote,
} from "lucide-react";
import { useWorkspace } from "./provider";
import {
  dateKey,
  hourInIslamabad,
  moodForHour,
  relativeTime,
} from "@/lib/domain";
import { TaskEditor } from "./task-editor";
export function Brand({ large = false }: { large?: boolean }) {
  return (
    <span className={`brand ${large ? "brand-large" : ""}`}>
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M5 25L14 7M18 25L27 7"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
        />
      </svg>
      <span>
        HAMID <b>OS</b>
      </span>
    </span>
  );
}
const nav = [
  { href: "/", label: "Overview", icon: House },
  { href: "/today", label: "My Day", icon: CalendarCheck },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/projects", label: "Projects", icon: Layers },
  { href: "/planner", label: "Planner", icon: CalendarDays },
  { href: "/analytics", label: "Analytics", icon: ChartNoAxesColumn },
  { href: "/goals", label: "Goals", icon: Flag },
  { href: "/assistant", label: "AI Assistant", icon: Sparkles },
];
const quotes = [
  "Build with purpose.",
  "Make today count.",
  "Progress is the priority.",
  "One step closer.",
  "Focus on what matters.",
  "Create something meaningful.",
  "Small wins. Bigger vision.",
  "Your next move matters.",
  "Own your momentum.",
  "Turn plans into progress.",
  "Work with intention.",
  "Every step matters.",
  "Design your momentum.",
  "Make the next move.",
  "Create the future you imagine.",
];
function Intro() {
  const [visible, setVisible] = useState(true);
  const [quote, setQuote] = useState<string | null>(null);
  const rotated = useRef(false);
  useEffect(() => {
    if (!rotated.current)
      try {
        const index =
          (Number(localStorage.getItem("hamid-os.quote") ?? "-1") + 1) %
          quotes.length;
        setQuote(quotes[index]);
        localStorage.setItem("hamid-os.quote", String(index));
      } catch {
        setQuote(quotes[0]);
      }
    rotated.current = true;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timer = setTimeout(() => setVisible(false), reduce ? 150 : 2400);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setVisible(false);
    };
    document.addEventListener("keydown", escape);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return visible ? (
    <div
      className="intro"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to HAMID OS"
      data-ready={quote !== null}
      onKeyDown={(event) => {
        if (event.key === "Tab") event.preventDefault();
      }}
    >
      <div className="intro-center">
        <Brand large />
        <p>{quote ?? "\u00a0"}</p>
        <span className="intro-track">
          <i />
        </span>
      </div>
      <button
        autoFocus
        className="intro-skip"
        onClick={() => setVisible(false)}
      >
        Skip introduction <kbd>Esc</kbd>
      </button>
    </div>
  ) : null;
}
type Weather = {
  temperature: number;
  text: string;
  condition: string;
  updatedAt: string;
  error?: string;
};
export function Shell({ children }: { children: ReactNode }) {
  const { data, now, ready, notice, notify, setEditTask } = useWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [notifications, setNotifications] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [voice, setVoice] = useState(false);
  const [focus, setFocus] = useState(false);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherError, setWeatherError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    const load = () =>
      fetch("/api/weather", { signal: abort.signal })
        .then(async (r) => {
          const json = await r.json();
          if (!r.ok) throw new Error(json.error);
          setWeather(json);
          setWeatherError("");
        })
        .catch((e) => {
          if (e.name !== "AbortError") setWeatherError(e.message);
        });
    load();
    const timer = setInterval(load, 900000);
    return () => {
      abort.abort();
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const mood =
    data.preferences.mood === "auto"
      ? moodForHour(hourInIslamabad(now))
      : data.preferences.mood;
  const condition =
    data.preferences.weather === "live"
      ? (weather?.condition ?? "clear")
      : data.preferences.weather;
  const WeatherIcon =
    condition === "rainy" || condition === "stormy"
      ? CloudRain
      : condition === "foggy"
        ? CloudFog
        : condition === "cloudy"
          ? Cloud
          : CloudSun;
  return (
    <div
      className={`app-frame reference-shell ${pathname === "/" ? "is-overview" : ""} mood-${mood} weather-${condition} ${data.preferences.reducedMotion ? "reduce-motion" : ""}`}
      style={
        {
          "--forest-intensity": data.preferences.intensity / 100,
        } as React.CSSProperties
      }
    >
      <div className="forest-background" />
      <div className="atmosphere" />
      <div className="weather-effect" />
      <header className="topbar">
        <Link href="/" aria-label="HAMID OS overview">
          <Brand />
        </Link>
        <button className="search-trigger" onClick={() => setSearchOpen(true)}>
          <Search size={21} />
          <span>Search tasks, projects, notes, or anything...</span>
          <kbd>⌘ K</kbd>
        </button>
        <div className="topbar-right">
          <Link
            href="/settings"
            className="weather-widget"
            title={
              weatherError ||
              `WeatherAPI.com · Updated ${weather?.updatedAt ?? "loading"}`
            }
          >
            <WeatherIcon size={32} />
            <span>
              <strong>Islamabad</strong>
              <small>
                {data.preferences.weather !== "live"
                  ? "Preview"
                  : weather
                    ? `${Math.round(weather.temperature)}°C`
                    : "—"}
                {" · "}
                {data.preferences.weather !== "live"
                  ? condition
                  : weatherError
                    ? "Weather unavailable"
                    : (weather?.text ?? "Loading")}
              </small>
            </span>
          </Link>
          <span className="header-divider" />
          <div className="clock-block">
            <time className="clock">
              {ready
                ? new Intl.DateTimeFormat("en-US", {
                    timeZone: "Asia/Karachi",
                    hour: "2-digit",
                    minute: "2-digit",
                  }).format(now)
                : "—"}
            </time>
            <span>
              {ready
                ? new Intl.DateTimeFormat("en-US", {
                    timeZone: "Asia/Karachi",
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  }).format(now)
                : "—"}
            </span>
          </div>
          <span className="header-divider" />
          <button
            className={`icon-button notification-button ${notifications ? "selected" : ""}`}
            aria-label="Notifications"
            onClick={() => setNotifications((o) => !o)}
          >
            <Bell size={25} />
            <i />
          </button>
          <Link href="/settings" className="profile">
            <span className="avatar">H</span>
            <span>
              Hamid<small>Founder</small>
            </span>
            <ChevronDown size={13} />
          </Link>
        </div>
        <button
          className="icon-button mobile-menu-button"
          aria-label="Open navigation"
          onClick={() => setMobileMenu(true)}
        >
          <Menu size={20} />
        </button>
      </header>
      <nav className="nav-rail" aria-label="Main navigation">
        {nav.map(({ href, label, icon: Icon }, i) => (
          <Link
            key={href}
            href={href}
            title={label}
            aria-label={label}
            aria-current={
              (href === "/" ? pathname === "/" : pathname.startsWith(href))
                ? "page"
                : undefined
            }
            className={`${i === 7 ? "nav-ai" : ""}`}
          >
            <Icon size={22} strokeWidth={1.6} />
            <span className="nav-tooltip">{label}</span>
          </Link>
        ))}
        <Link
          href="/settings#workspace"
          title="Team · workspace settings"
          aria-label="Team workspace settings"
        >
          <Users size={22} strokeWidth={1.6} />
          <span className="nav-tooltip">Team</span>
        </Link>
        <div className="nav-separator" />
        <button
          onClick={() => setFocus(true)}
          aria-label="Start focus session"
          title="Focus session"
        >
          <Focus size={22} strokeWidth={1.6} />
          <span className="nav-tooltip">Focus session</span>
        </button>
        <Link
          href="/settings"
          title="Settings"
          aria-label="Settings"
          aria-current={pathname === "/settings" ? "page" : undefined}
        >
          <Settings size={22} strokeWidth={1.6} />
          <span className="nav-tooltip">Settings</span>
        </Link>
        <Link
          href="/settings#workspace"
          className="workspace-switch"
          aria-label="Founder workspace"
        >
          <Trees size={31} />
          <span className="nav-tooltip">
            Founder’s<small>Workspace</small>
          </span>
          <ChevronDown size={14} />
        </Link>
      </nav>
      <main
        id="main"
        className={`main-content ${pathname === "/" ? "overview-content" : ""}`}
      >
        {ready ? (
          children
        ) : (
          <div className="loading-workspace" aria-label="Loading workspace">
            <span />
            <span />
            <span />
          </div>
        )}
      </main>
      <footer className="app-footer">
        <span className="workspace-disclosure">
          <i />
          Personal workspace <span className="footer-divider">/</span> Local
          sample data
        </span>
        <blockquote className="footer-quote">
          <Quote size={27} fill="currentColor" />
          <span>Small wins. Bigger vision.</span>
        </blockquote>
        <button
          className="voice-trigger"
          aria-label="Open HAMID Voice"
          onClick={() => setVoice(true)}
        >
          <span className="voice-waves" aria-hidden="true">
            <svg viewBox="0 0 460 100" preserveAspectRatio="none">
              <path d="M0 90 C140 -10 220 90 460 25" />
              <path d="M0 65 C120 40 240 110 460 45" />
            </svg>
          </span>
          <span className="mini-orb">
            <AudioLines size={39} />
          </span>
          <span className="voice-trigger-copy">
            <strong>HAMID Voice</strong>
            <small>Tap to talk · Ask · Plan · Create</small>
          </span>
        </button>
      </footer>
      {notifications && (
        <div className="notification-popover glass">
          <div className="card-heading">
            <h2>Your activity</h2>
            <button
              className="icon-button"
              aria-label="Close notifications"
              onClick={() => setNotifications(false)}
            >
              <X size={16} />
            </button>
          </div>
          {data.activity.slice(0, 4).map((a) => (
            <div className="notification-entry" key={a.id}>
              <span>{a.text}</span>
              <small>{relativeTime(a.at, now.getTime())}</small>
            </div>
          ))}
          <Link
            className="subtle-link"
            href="/activity"
            onClick={() => setNotifications(false)}
          >
            View all activity <ArrowUpRight size={14} />
          </Link>
        </div>
      )}
      <Dialog.Root open={searchOpen} onOpenChange={setSearchOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="modal-overlay" />
          <Dialog.Content
            className="command-dialog"
            aria-describedby="search-help"
          >
            <Dialog.Title className="sr-only">
              Search your workspace
            </Dialog.Title>
            <Dialog.Description id="search-help" className="sr-only">
              Find tasks, projects, or navigate to a workspace page.
            </Dialog.Description>
            <div className="command-input">
              <Search size={20} />
              <input
                autoFocus
                placeholder="Where would you like to go?"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <Dialog.Close className="icon-button" aria-label="Close search">
                <X size={18} />
              </Dialog.Close>
            </div>
            <div className="command-results">
              <p>Tasks & projects</p>
              {data.tasks
                .filter((t) =>
                  t.title.toLowerCase().includes(query.toLowerCase()),
                )
                .slice(0, 5)
                .map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setSearchOpen(false);
                      setEditTask(t);
                    }}
                  >
                    <CheckSquare size={16} />
                    <span>
                      {t.title}
                      <small>
                        {data.projects.find((p) => p.id === t.projectId)?.name}{" "}
                        · {t.status}
                      </small>
                    </span>
                    <ArrowUpRight size={14} />
                  </button>
                ))}
              {data.projects
                .filter((p) =>
                  p.name.toLowerCase().includes(query.toLowerCase()),
                )
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      router.push(`/projects/${p.id}`);
                      setSearchOpen(false);
                    }}
                  >
                    <Layers size={16} />
                    <span>
                      {p.name}
                      <small>Project</small>
                    </span>
                    <ArrowUpRight size={14} />
                  </button>
                ))}
              {nav
                .filter((n) =>
                  n.label.toLowerCase().includes(query.toLowerCase()),
                )
                .map((n) => (
                  <button
                    key={n.href}
                    onClick={() => {
                      router.push(n.href);
                      setSearchOpen(false);
                    }}
                  >
                    <n.icon size={16} />
                    <span>{n.label}</span>
                    <Command size={13} />
                  </button>
                ))}
              {query &&
                !data.tasks.some((t) =>
                  t.title.toLowerCase().includes(query.toLowerCase()),
                ) &&
                !data.projects.some((p) =>
                  p.name.toLowerCase().includes(query.toLowerCase()),
                ) &&
                !nav.some((n) =>
                  n.label.toLowerCase().includes(query.toLowerCase()),
                ) && (
                  <div className="empty-state">
                    No matches. Try a different word.
                  </div>
                )}
            </div>
            <div className="command-footer">
              <button
                className="subtle-link"
                onClick={() => {
                  setSearchOpen(false);
                  setEditTask("new");
                }}
              >
                <Plus size={14} />
                Create a task
              </button>
              <span>Esc to close</span>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root open={mobileMenu} onOpenChange={setMobileMenu}>
        <Dialog.Portal>
          <Dialog.Overlay className="modal-overlay" />
          <Dialog.Content
            className="mobile-nav-dialog"
            aria-describedby={undefined}
          >
            <Dialog.Title>
              <Brand />
            </Dialog.Title>
            <Dialog.Close
              className="icon-button close-button"
              aria-label="Close navigation"
            >
              <X size={20} />
            </Dialog.Close>
            {[
              ...nav,
              { href: "/settings", label: "Settings", icon: Settings },
            ].map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setMobileMenu(false)}
              >
                <n.icon size={20} />
                {n.label}
              </Link>
            ))}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <FocusDialog open={focus} setOpen={setFocus} />
      <VoiceDialog open={voice} setOpen={setVoice} />
      <TaskEditor />
      <Intro />
      {notice && (
        <div className="toast" role="status">
          <Check size={16} />
          {notice}
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => notify("")}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
function FocusDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const { update, notify } = useWorkspace();
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [end, setEnd] = useState(0);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSeconds(left);
      if (left === 0) {
        setRunning(false);
        update((d) => ({
          ...d,
          sessions: [
            ...d.sessions,
            { id: crypto.randomUUID(), date: dateKey(), minutes: 25 },
          ],
          activity: [
            {
              id: crypto.randomUUID(),
              kind: "focus",
              text: "25-minute focus session completed",
              at: new Date().toISOString(),
            },
            ...d.activity,
          ],
        }));
        notify("Focus session complete. Take a breath.");
      }
    }, 300);
    return () => clearInterval(timer);
  }, [running, end, update, notify]);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          className="focus-dialog"
          aria-describedby="focus-description"
        >
          <Dialog.Close
            className="icon-button close-button"
            aria-label="Close focus session"
          >
            <X size={20} />
          </Dialog.Close>
          <Focus size={30} />
          <Dialog.Title>One thing at a time.</Dialog.Title>
          <Dialog.Description id="focus-description">
            A little space for uninterrupted work.
          </Dialog.Description>
          <div className="focus-clock">
            {String(Math.floor(seconds / 60)).padStart(2, "0")}
            <span>:</span>
            {String(seconds % 60).padStart(2, "0")}
          </div>
          <div className="center-actions">
            <button
              className="primary"
              disabled={seconds === 0}
              onClick={() => {
                if (!running) setEnd(Date.now() + seconds * 1000);
                setRunning(!running);
              }}
            >
              {running ? <Pause size={16} /> : <Play size={16} />}
              {running ? "Pause" : "Begin focus"}
            </button>
            <button
              className="secondary"
              onClick={() => {
                setRunning(false);
                setSeconds(1500);
              }}
            >
              <RotateCcw size={15} />
              Reset
            </button>
          </div>
          <p className="small muted">
            You can close this panel. Your timer keeps running.
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function VoiceDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const [state, setState] = useState("Ready");
  const router = useRouter();
  useEffect(() => {
    if (!open) {
      setState("Ready");
      return;
    }
    if (state === "Listening preview") {
      const timer = setTimeout(() => setState("Thinking preview"), 2200);
      return () => clearTimeout(timer);
    }
    if (state === "Thinking preview") {
      const timer = setTimeout(() => setState("Response preview"), 1800);
      return () => clearTimeout(timer);
    }
  }, [state, open]);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="voice-overlay" />
        <Dialog.Content
          className="voice-dialog"
          aria-describedby="voice-description"
        >
          <Dialog.Close
            className="icon-button close-button"
            aria-label="Close voice preview"
          >
            <X size={24} />
          </Dialog.Close>
          <Brand />
          <div className={`voice-orb ${state !== "Ready" ? "listening" : ""}`}>
            <div />
            <div />
            <div />
          </div>
          <Dialog.Title>
            {state === "Response preview"
              ? "Start with one meaningful step."
              : "A little space to think out loud."}
          </Dialog.Title>
          <Dialog.Description id="voice-description">
            Voice preview · Your microphone is off
          </Dialog.Description>
          <p className="voice-state" aria-live="polite">
            {state}
          </p>
          <div className="center-actions">
            <button
              className="secondary"
              onClick={() => setState("Listening preview")}
            >
              <Mic size={16} />
              Preview voice experience
            </button>
            <button
              className="primary"
              onClick={() => {
                setOpen(false);
                router.push("/assistant");
              }}
            >
              Talk to HAMID AI
            </button>
          </div>
          <p className="small muted">
            Voice is a visual demonstration. Text chat connects to Gemini.
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
