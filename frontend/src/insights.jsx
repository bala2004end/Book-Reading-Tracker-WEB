import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Trophy,
  BookOpen,
  LibraryBig,
  Clock,
  CheckCircle2,
  Target,
  ArrowRight,
  CalendarDays,
} from "lucide-react";
import { useApp } from "./main";
import { date, fmt, add, diff, pct, sum, range } from "./data";
import { Add, Progress, Sessions, Empty } from "./records";
function month(d, n) {
  let x = date(d.slice(0, 7) + "-01");
  x.setUTCMonth(x.getUTCMonth() + n);
  return x.toISOString().slice(0, 10);
}
function Calendar() {
  const { today, day, logs } = useApp(),
    [key, set] = useState(today),
    start = month(key, 0),
    selected = day(key);
  return (
    <>
      <article>
        <div className="row">
          <button
            aria-label="Previous month"
            onClick={() => set(month(key, -1))}
          >
            <ChevronLeft />
          </button>
          <h2 className="text-center grow">
            {fmt(key, { month: "long", year: "numeric" })}
          </h2>
          <button aria-label="Next month" onClick={() => set(month(key, 1))}>
            <ChevronRight />
          </button>
        </div>
        <div className="calendar">
          {"Sun Mon Tue Wed Thu Fri Sat".split(" ").map((x) => (
            <small key={x}>{x}</small>
          ))}
          {range(date(start).getUTCDay()).map((i) => (
            <i key={i} />
          ))}
          {range(diff(month(key, 1), start)).map((i) => {
            let a = day(add(start, i));
            return (
              <button
                key={a.date}
                className={a.state + (a.date === key ? " selected" : "")}
                onClick={() => set(a.date)}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <div className="row flex-wrap">
          {["met", "partial", "miss", "inactive"].map((x, i) => (
            <small key={x}>
              <i className={x} />
              {["Goal met", "Read", "Missed", "Inactive"][i]}
            </small>
          ))}
        </div>
      </article>
      <h3>
        {fmt(key)} · {selected.pages} pages · {selected.minutes} min
      </h3>
      <Sessions list={logs.filter((l) => l.date === key)} />
    </>
  );
}
function Chart({ rows, metric = "pages" }) {
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height={210}>
        <BarChart data={rows}>
          <CartesianGrid
            vertical={false}
            stroke="var(--line)"
            strokeDasharray="4 4"
          />
          <XAxis
            dataKey="name"
            tickLine={false}
            axisLine={false}
            fontSize={11}
          />
          <YAxis
            width={36}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            fontSize={11}
          />
          <Tooltip
            contentStyle={{ background: "var(--surface)", borderRadius: 12 }}
            cursor={{ fill: "var(--wash)" }}
          />
          <Bar
            isAnimationActive={false}
            dataKey={metric}
            fill="var(--bar)"
            maxBarSize={32}
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
function Heat() {
  const { today, day } = useApp();
  return (
    <article>
      <h3>Reading consistency</h3>
      <p>Last 52 weeks · darker squares mean more pages</p>
      <div className="heat">
        {range(364).map((i) => {
          let a = day(add(today, i - 363));
          return (
            <i
              key={i}
              title={a.date + " · " + a.pages + " pages"}
              style={{
                background: a.pages ? "var(--bar)" : "var(--line)",
                opacity: a.pages ? Math.min(1, 0.3 + a.pages / 65) : 1,
              }}
            />
          );
        })}
      </div>
    </article>
  );
}
function Stat({ icon: Icon, label, value, sub }) {
  return (
    <article className="stat">
      <div className="row">
        <Icon />
        <span>{label}</span>
      </div>
      <h2>{value}</h2>
      <p>{sub}</p>
    </article>
  );
}
export default function Insights({ calendar, analytics }) {
  const {
    today,
    books,
    done,
    logs,
    day,
    now,
    notes,
    streak: s,
    profile,
    find,
    activity,
  } = useApp();
  const [view, set] = useState("Week");
  if (calendar) return <Calendar />;
  const weekStart = add(today, -((date(today).getUTCDay() + 6) % 7));
  const weeks = range(8).map((i) => {
    let d = add(weekStart, 7 * (i - 7));
    return {
      name: fmt(d),
      pages: sum(activity.filter((a) => a.date >= d && a.date < add(d, 7))),
    };
  });
  const months = range(6).map((i) => {
    let d = month(today, i - 5),
      match = (x) => x?.startsWith(d.slice(0, 7));
    return {
      name: fmt(d, { month: "short" }),
      pages: sum(activity.filter((a) => match(a.date))),
      books: done.filter((b) => match(b.finished)).length,
    };
  });
  const days = range(view === "Week" ? 7 : 30).map((i) => {
    let d = add(today, i - (view === "Week" ? 6 : 29));
    return {
      name: fmt(
        d,
        view === "Week"
          ? { weekday: "short" }
          : { day: "numeric", month: "short" },
      ),
      pages: day(d).pages,
    };
  });
  const active = books
    .filter((b) => ["Overdue", "Currently Reading"].includes(b.status))
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  let total = sum(logs),
    first = activity.map((a) => a.date).sort()[0],
    elapsed = first ? diff(today, first) + 1 : 0;
  const daily = (
    <article>
      <div className="row">
        <h3 className="grow">Reading activity</h3>
        {["Week", "Month"].map((x) => (
          <button
            key={x}
            className={view === x ? "pill" : ""}
            onClick={() => set(x)}
          >
            {x}
          </button>
        ))}
      </div>
      <p>
        {sum(days)} pages in the last {days.length} days
      </p>
      <Chart rows={days} />
    </article>
  );
  const target = (
    <article className="goal">
      <h3>Today’s goal</h3>
      <div
        className="ring"
        style={{ "--p": Math.min(100, pct(now.pages, now.target)) + "%" }}
      >
        <h2>
          {now.pages}
          <small> / {now.target}</small>
        </h2>
      </div>
      <strong>
        {now.pages
          ? now.pages >= now.target
            ? "Goal achieved"
            : "Reading logged"
          : now.target
            ? "No pages logged yet"
            : "No active goal"}
      </strong>
      <p>
        {now.target
          ? pct(now.pages, now.target) + "% of target"
          : "Add a reading plan"}
      </p>
    </article>
  );
  return (
    <>
      {analytics ? (
        <h1>Reading analytics</h1>
      ) : (
        <div className="hero">
          <div>
            <small>
              {fmt(today, { weekday: "long", month: "long", day: "numeric" })}
            </small>
            <h1>Welcome back, {profile.name.split(" ")[0]}!</h1>
            <p>
              “
              {
                [
                  "A page a day makes room for a new idea.",
                  "Every chapter begins with a single page.",
                  "Read slowly. Let the good ideas stay.",
                ][date(today).getUTCDate() % 3]
              }
              ”
            </p>
            <Add type="log" label="Log Today’s Reading" />
          </div>
        </div>
      )}
      <div className="stats">
        <Stat
          icon={Flame}
          label="Reading streak"
          value={s.currentCount + (s.currentCount === 1 ? " day" : " days")}
          sub={"Best " + s.highest + " · Consecutive " + s.consecutive}
        />
        <Stat
          icon={LibraryBig}
          label="Total books"
          value={books.length}
          sub={
            books.filter((b) => b.status === "Currently Reading").length +
            " currently reading"
          }
        />
        <Stat
          icon={CheckCircle2}
          label="Completed"
          value={done.length}
          sub={pct(done.length, books.length) + "% completion rate"}
        />
        <Stat
          icon={BookOpen}
          label="Pages read"
          value={total}
          sub={sum(logs, "minutes") + " minutes reading"}
        />
      </div>
      {analytics && (
        <div className="stats">
          <Stat
            icon={Clock}
            label="Daily average"
            value={elapsed ? (total / elapsed).toFixed(1) : 0}
            sub="Pages since first session"
          />
          <Stat icon={CalendarDays} label="Missed days" value={s.missed} />
          <Stat
            icon={Target}
            label="Daily achievement"
            value={pct(now.pages, now.target) + "%"}
          />
          <Stat icon={Trophy} label="Active days" value={activity.length} />
        </div>
      )}
      <div className="split">
        {daily}
        {target}
      </div>
      {analytics ? (
        <>
          <div className="pair">
            <article>
              <h3>Pages per week</h3>
              <Chart rows={weeks} />
            </article>
            <article>
              <h3>Pages per month</h3>
              <Chart rows={months} />
            </article>
            <article>
              <h3>Books completed per month</h3>
              <Chart rows={months} metric="books" />
            </article>
            <article>
              <h3>Pages by category</h3>
              <Chart
                rows={[...new Set(books.map((b) => b.category || "Other"))].map(
                  (name) => ({
                    name,
                    pages: sum(
                      books.filter((b) => (b.category || "Other") === name),
                      "read",
                    ),
                  }),
                )}
              />
            </article>
          </div>
          <article>
            <h3>Reading pace</h3>
            {books.map((b) => {
              let expected = Math.min(
                b.pages,
                Math.ceil(
                  ((b.days -
                    b.left +
                    (today >= b.startDate && b.left ? 1 : 0)) *
                    b.pages) /
                    b.days,
                ),
              );
              return (
                <div className="pace" key={b.id}>
                  <strong>{b.title}</strong>
                  <p>
                    Actual {b.read} · Expected {expected} pages · {b.revised}{" "}
                    pages/day remaining
                  </p>
                  <Progress value={b.progress} />
                </div>
              );
            })}
          </article>
        </>
      ) : (
        <div className="pair">
          <article>
            <h3>Upcoming deadlines</h3>
            {active.length ? (
              active.slice(0, 5).map((b) => (
                <Link className="pace block" to={"/books/" + b.id} key={b.id}>
                  {b.title}
                  <p>
                    {fmt(b.deadline)} ·{" "}
                    {b.status === "Overdue" ? "Overdue" : b.left + " days left"}{" "}
                    · {b.revised} pages/day
                  </p>
                  <Progress value={b.progress} />
                </Link>
              ))
            ) : (
              <p>
                No deadlines. <Link to="/add">Plan a book</Link>
              </p>
            )}
          </article>
          <article>
            <h3>Recent notes</h3>
            {notes.length ? (
              notes.slice(0, 4).map((n) => (
                <Link
                  className="pace block"
                  to={"/books/" + n.bookId}
                  key={n.id}
                >
                  {n.title}
                  <p>
                    {find(n.bookId)?.title} · {n.kind}
                  </p>
                </Link>
              ))
            ) : (
              <p>Your saved notes will appear here.</p>
            )}
          </article>
        </div>
      )}
      <Heat />
    </>
  );
}
