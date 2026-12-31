import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});
api.interceptors.request.use((c) => {
  if (sessionStorage.jwt)
    c.headers.Authorization = "Bearer " + sessionStorage.jwt;
  return c;
});
export const date = (d) => new Date(d + "T12:00:00Z");
export const add = (d, n) =>
  new Date(+date(d) + 86400000 * n).toISOString().slice(0, 10);
export const diff = (a, b) => Math.round((date(a) - date(b)) / 86400000);
export const fmt = (d, opts = { month: "short", day: "numeric" }) =>
  date(d).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
export const sum = (a, k = "pages") => a.reduce((s, x) => s + (x[k] || 0), 0);
export const range = (n) => Array.from({ length: n }, (_, i) => i);
export const pct = (x, y) => (y ? Math.round((x / y) * 100) : 0);
export const kinds = [
  "Chapter",
  "Page",
  "Daily summary",
  "Lesson",
  "Quote",
  "Reflection",
  "Implementation",
  "Vocabulary",
];
export function derive(d) {
  const { today, logs, activity } = d;
  const books = d.books.map((b) => {
    const list = logs.filter((x) => x.bookId === b.id),
      read = sum(list),
      remaining = b.pages - read,
      deadline = add(b.startDate, b.days - 1),
      left = Math.max(0, Math.min(b.days, diff(deadline, today) + 1));
    const status = !remaining
      ? "Completed"
      : b.paused
        ? "Paused"
        : today > deadline
          ? "Overdue"
          : today < b.startDate
            ? "Planned"
            : "Currently Reading";
    return {
      ...b,
      list,
      read,
      remaining,
      deadline,
      left,
      status,
      progress: pct(read, b.pages),
      daily: Math.ceil(b.pages / b.days),
      revised: Math.ceil(remaining / Math.max(1, left)),
      finished: !remaining
        ? list
            .map((x) => x.date)
            .sort()
            .at(-1)
        : null,
    };
  });
  const byDate = Object.fromEntries(activity.map((a) => [a.date, a]));
  const day = (key) => {
    const pages = byDate[key]?.pages || 0,
      minutes = byDate[key]?.minutes || 0;
    const target = books.reduce((s, b) => {
      if (b.startDate > key || b.paused || (b.finished && b.finished < key))
        return s;
      const before = sum(b.list.filter((x) => x.date < key));
      return (
        s +
        Math.ceil((b.pages - before) / Math.max(1, diff(b.deadline, key) + 1))
      );
    }, 0);
    return {
      date: key,
      pages,
      minutes,
      target,
      state:
        key > today
          ? "inactive"
          : pages
            ? pages >= target
              ? "met"
              : "partial"
            : target && key < today
              ? "miss"
              : "inactive",
    };
  };
  return {
    ...d,
    books,
    day,
    now: day(today),
    find: (id) => books.find((b) => b.id === +id),
    done: books.filter((b) => !b.remaining),
  };
}
