import React, {
  useState,
  useEffect,
  useRef,
  createContext,
  useContext,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  useNavigate,
  useLocation,
  Navigate,
} from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  LibraryBig,
  PlusCircle,
  NotebookPen,
  Lightbulb,
  CalendarDays,
  ChartColumn,
  Trophy,
  Bell,
  Settings,
  LogOut,
  LayoutDashboard,
  PanelLeft,
  Menu,
  X,
  Moon,
  Sun,
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
  Sparkles,
  BookOpenCheck,
  Check,
  Feather,
} from "lucide-react";
import confetti from "canvas-confetti";
import { api, derive, fmt } from "./data";
import Sky from "./Sky";
import { Editor, Books, Daily, Notes, Actions, Detail } from "./records";
import "@fontsource-variable/dm-sans";
import "@fontsource/fraunces/500.css";
import "./style.css";
const Insights = lazy(() => import("./insights"));
const Context = createContext();
export const useApp = () => useContext(Context);
const nav = [
  ["", "Dashboard", LayoutDashboard],
  ["books", "My Books", LibraryBig],
  ["add", "Add Book", PlusCircle],
  ["daily", "Daily Reading", BookOpenCheck],
  ["notes", "My Notes", NotebookPen],
  ["actions", "Apply What You Learn", Lightbulb],
  ["calendar", "Reading Calendar", CalendarDays],
  ["analytics", "Analytics", ChartColumn],
  ["achievements", "Achievements", Trophy],
  ["notifications", "Notifications", Bell],
  ["settings", "Settings", Settings],
];
function Brand({ animated = false, signup }) {
  return (
    <div className="brand">
      {animated ? (
        <div className="bookLogo" key={String(signup)} aria-hidden="true">
          <div className="openBook">
            <i className="leftLeaf" />
            <i className="rightLeaf" />
            <i className="turnLeaf" />
            <i className="turnLeaf" />
          </div>
        </div>
      ) : (
        <span>
          <BookOpen size={32} strokeWidth={1.7} />
          <Sparkles size={15} />
        </span>
      )}
      ReadQuest
    </div>
  );
}
function passwordChecks(value) {
  return [
    ["8 or more characters", [...value].length >= 8],
    ["Uppercase letter", /\p{Lu}/u.test(value)],
    ["Lowercase letter", /\p{Ll}/u.test(value)],
    ["Number", /\p{Nd}/u.test(value)],
    ["Symbol (!, @, #…)", /[\p{P}\p{S}]/u.test(value)],
    ...(new TextEncoder().encode(value).length > 72
      ? [["Exceeds 72 UTF-8 bytes", false]]
      : []),
  ];
}
function Auth({ login, theme }) {
  const [signup, set] = useState(false),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [visible, show] = useState(false),
    [error, err] = useState(""),
    [busy, wait] = useState(false);
  const checks = signup ? passwordChecks(password) : [];
  const valid = checks.every(([, ok]) => ok) && password === confirm;
  async function submit(e) {
    e.preventDefault();
    if (busy || (signup && !valid)) return;
    wait(true);
    err("");
    try {
      const { data } = await api.post(
        "/auth/" + (signup ? "register" : "login"),
        Object.fromEntries(new FormData(e.target)),
      );
      sessionStorage.jwt = data.token;
      login();
    } catch (e) {
      err(
        e.response?.data?.message ||
          "Cannot reach ReadQuest. Check your connection and try again.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <main className="auth">
      <section className="art">
        <Sky />
        <div>
          <div className="ornament">
            <i />
            <Feather size={23} />
            <i />
          </div>
          <h2>Read. Learn. Grow.</h2>
          <p>Your personal reading journal</p>
        </div>
      </section>
      <section className="authForm">
        {theme}
        <motion.form
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={submit}
        >
          <Brand animated signup={signup} />
          <h1>{signup ? "Create your account" : "Welcome back"}</h1>
          <p>
            {signup
              ? "Start your personal reading journal."
              : "Sign in to continue your reading journey."}
          </p>
          {signup && (
            <label>
              Your name
              <div className="input">
                <UserRound />
                <input
                  required
                  name="name"
                  pattern={".*\\S.*"}
                  autoComplete="name"
                  maxLength={100}
                  placeholder="Your name"
                />
              </div>
            </label>
          )}
          <label>
            Email address
            <div className="input">
              <Mail />
              <input
                name="email"
                required
                type="email"
                autoComplete="email"
                maxLength={240}
                placeholder="you@example.com"
              />
            </div>
          </label>
          <label>
            Password
            <div className="input">
              <LockKeyhole />
              <input
                required
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby={signup ? "requirements" : undefined}
                autoComplete={signup ? "new-password" : "current-password"}
                type={visible ? "text" : "password"}
                minLength={8}
                maxLength={72}
                placeholder={
                  signup ? "At least 8 characters" : "Enter your password"
                }
              />
              <button
                type="button"
                aria-label="Toggle password visibility"
                onClick={() => show(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {signup && (
            <>
              <ul id="requirements" className="requirements" aria-live="polite">
                {checks.map(([text, ok]) => (
                  <li key={text} className={ok ? "passed" : ""}>
                    <span aria-hidden="true">{ok && <Check />}</span>
                    <span className="sr-only">{ok ? "Met" : "Required"}</span>
                    {text}
                  </li>
                ))}
              </ul>
              <label>
                Confirm password
                <div className="input">
                  <LockKeyhole />
                  <input
                    required
                    autoComplete="new-password"
                    maxLength={72}
                    type={visible ? "text" : "password"}
                    value={confirm}
                    placeholder="Re-enter your password"
                    onChange={(e) => setConfirm(e.target.value)}
                    aria-invalid={!!confirm && password !== confirm}
                    aria-describedby="match-message"
                  />
                  {confirm && password === confirm && <Check />}
                </div>
              </label>
              <div id="match-message" aria-live="polite">
                {confirm && password !== confirm && (
                  <small>Passwords do not match.</small>
                )}
              </div>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            className="primary w-full"
            disabled={busy || (signup && !valid)}
          >
            {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
            <ArrowRight size={18} />
          </button>
          <footer>
            {signup ? "Already have an account?" : "New to ReadQuest?"}{" "}
            <button
              type="button"
              onClick={() => {
                set(!signup);
                setPassword("");
                setConfirm("");
                show(false);
                err("");
              }}
            >
              {signup ? "Sign in" : "Create an account"}
            </button>
          </footer>
        </motion.form>
      </section>
    </main>
  );
}
function App() {
  const [d, data] = useState(),
    [signed, sign] = useState(!!sessionStorage.jwt),
    [error, err] = useState(""),
    [modal, open] = useState(),
    [toast, tell] = useState(""),
    [small, collapse] = useState(false),
    [mobile, menu] = useState(false),
    [dark, toggle] = useState(localStorage.theme === "dark");
  const route = useLocation(),
    go = useNavigate(),
    timer = useRef(),
    serial = useRef(0);
  function toastMsg(t) {
    tell(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => tell(""), 4000);
  }
  function exit() {
    serial.current++;
    delete sessionStorage.jwt;
    data(null);
    sign(false);
    open(null);
    menu(false);
    go("/");
  }
  function fail(e) {
    if (e.response?.status === 401) exit();
    let msg =
      e.response?.data?.message || "Could not save changes. Please retry.";
    toastMsg(msg);
    return msg;
  }
  async function refresh(compare = false) {
    let id = ++serial.current;
    try {
      let result = derive((await api.get("/dashboard")).data);
      if (id !== serial.current) return;
      data(result);
      err("");
      if (compare && d) {
        let rewards = result.awards.filter(
          (a) => !d.awards.some((v) => v.id === a.id),
        );
        if (rewards.length)
          toastMsg(
            "🏆 Unlocked · " +
              rewards
                .map((r) => result.badges.find((b) => b.id === r.badgeId).name)
                .join(", "),
          );
        let finished = result.done.find(
          (b) => !d.done.some((x) => x.id === b.id),
        );
        if (finished) {
          confetti({
            particleCount: 65,
            spread: 80,
            colors: ["#c5a150", "#2a7159"],
            disableForReducedMotion: true,
          });
          open({
            type: "review",
            book: finished,
            row: result.reviews.find((x) => x.bookId === finished.id),
          });
        }
      }
    } catch (e) {
      if (e.response?.status === 401) exit();
      else err("Unable to refresh your library.");
    }
  }
  useEffect(() => {
    if (!signed) return;
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 60000);
    return () => clearInterval(timer);
  }, [signed]);
  useEffect(() => {
    menu(false);
    window.scrollTo(0, 0);
  }, [route.pathname]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  const theme = (
    <button
      aria-label="Switch theme"
      className="icon theme"
      onClick={() => toggle(!dark)}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
  if (!signed) return <Auth theme={theme} login={() => sign(true)} />;
  const retry = error && (
    <button role="alert" onClick={() => refresh()}>
      {error} Retry
    </button>
  );
  if (!d)
    return <div className="loading">{retry || "Opening your journal…"}</div>;
  async function mutate(method, url, body, msg = "Saved") {
    try {
      let r = await api({ method, url, data: body });
      if (msg) {
        open(null);
        toastMsg(msg);
      }
      await refresh(true);
      return r.data ?? true;
    } catch (e) {
      fail(e);
      return false;
    }
  }
  const links = nav.map(([path, title, Icon]) => (
    <NavLink title={title} key={title} to={"/" + path}>
      <Icon />
      <span>{title}</span>
    </NavLink>
  ));
  return (
    <Context.Provider value={{ ...d, open, mutate, toastMsg, fail, refresh }}>
      <div
        className={
          "shell " + (small ? "small " : "") + (mobile ? "mobile" : "")
        }
      >
        {mobile && (
          <button
            aria-label="Close menu"
            className="shade"
            onClick={() => menu(false)}
          />
        )}
        <aside>
          <Brand />
          <nav>{links}</nav>
          <button
            title="Logout"
            onClick={async () => {
              try {
                await api.post("/auth/logout");
                exit();
              } catch (e) {
                fail(e);
              }
            }}
          >
            <LogOut />
            <span>Logout</span>
          </button>
        </aside>
        <div className="workspace">
          <header>
            <button
              aria-label="Toggle sidebar"
              className="icon"
              onClick={() =>
                window.innerWidth <= 900 ? menu(!mobile) : collapse(!small)
              }
            >
              <PanelLeft />
            </button>
            <strong>
              {nav.find((n) => n[0] === route.pathname.split("/")[1])?.[1]}
            </strong>
            <div className="grow" />
            {theme}
            <Link className="icon relative" to="/notifications">
              <Bell />
              {d.notifications.some((n) => !n.seen) && <i className="dot" />}
            </Link>
            <Link className="avatar" to="/settings">
              {d.profile.name[0]}
            </Link>
          </header>
          <main className="page">
            {retry}
            <motion.div
              key={route.pathname}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Suspense fallback={<div className="loading" />}>
                <Routes>
                  <Route path="/" element={<Insights />} />
                  <Route path="/analytics" element={<Insights analytics />} />
                  <Route path="/calendar" element={<Insights calendar />} />
                  <Route path="/books" element={<Books />} />
                  <Route path="/books/:id" element={<Detail />} />
                  <Route path="/daily" element={<Daily />} />
                  <Route path="/notes" element={<Notes />} />
                  <Route path="/actions" element={<Actions />} />
                  <Route path="/add" element={<Editor type="book" inline />} />
                  <Route
                    path="/settings"
                    element={
                      <Editor
                        type="settings"
                        inline
                        row={{ ...d.settings, name: d.profile.name }}
                      />
                    }
                  />
                  <Route
                    path="/achievements"
                    element={
                      <>
                        <h1>Achievements</h1>
                        <div className="cards">
                          {d.badges.map((b) => {
                            let a = d.awards.find((x) => x.badgeId === b.id);
                            return (
                              <article
                                key={b.id}
                                className={a ? "earned" : "opacity-65"}
                              >
                                <Trophy />
                                <h3>{b.name}</h3>
                                <p>
                                  {a
                                    ? "Unlocked " +
                                      fmt(a.createdAt.slice(0, 10))
                                    : b.id === 12
                                      ? "Save five notes"
                                      : b.id === 13
                                        ? "Apply a lesson"
                                        : "Locked"}
                                </p>
                              </article>
                            );
                          })}
                        </div>
                      </>
                    }
                  />
                  <Route
                    path="/notifications"
                    element={
                      <>
                        <h1>Notifications</h1>
                        {!d.notifications.length && (
                          <article>
                            All caught up. Manage daily reminders in{" "}
                            <Link to="/settings">Settings</Link>.
                          </article>
                        )}
                        {d.notifications.map((n) => (
                          <article className="row" key={n.id}>
                            <Bell />
                            <div className="grow">
                              {n.message}
                              <p>{new Date(n.createdAt).toLocaleString()}</p>
                            </div>
                            {n.seen ? (
                              <Check />
                            ) : (
                              <button
                                onClick={() =>
                                  mutate("put", "/notifications/" + n.id)
                                }
                              >
                                Mark read
                              </button>
                            )}
                          </article>
                        ))}
                      </>
                    }
                  />
                  <Route path="*" element={<Navigate to="/" />} />
                </Routes>
              </Suspense>
            </motion.div>
          </main>
        </div>
        <nav className="bottom">
          {[links[0], links[1], links[3], links[4]]}
          <button onClick={() => menu(true)}>
            <Menu />
            More
          </button>
        </nav>
        {modal && (
          <div className="overlay">
            <Editor key={modal.type} {...modal} />
          </div>
        )}
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              className="toast"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
