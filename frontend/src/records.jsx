import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Plus,
  X,
  Pencil,
  Trash2,
  BookOpen,
  Pin,
  Bookmark,
  Download,
  Check,
  Clock,
  Feather,
} from "lucide-react";
import DOMPurify from "dompurify";
import { useApp } from "./main";
import { api, fmt, add, sum, kinds } from "./data";
const clean = (s) =>
  DOMPurify.sanitize(s, {
    ALLOWED_TAGS: [
      "p",
      "div",
      "br",
      "strong",
      "b",
      "i",
      "u",
      "em",
      "h2",
      "h3",
      "ol",
      "ul",
      "li",
      "mark",
      "span",
    ],
    ALLOWED_ATTR: [],
  });
const titles = {
  book: "book",
  log: "reading session",
  action: "lesson",
  note: "note",
  review: "Book review",
  settings: "Settings",
};
const paths = {
  book: "books",
  log: "reading-logs",
  action: "learning-actions",
  note: "notes",
};
export function Editor({ type, row, book, inline }) {
  const {
    open,
    books,
    today,
    mutate,
    toastMsg,
    profile,
    fail,
    refresh,
    notes,
  } = useApp();
  const go = useNavigate(),
    [v, set] = useState(() => ({
      bookId: book?.id || books[0]?.id,
      date: today,
      startDate: today,
      kind: kinds[0],
      status: "Pending",
      ...row,
    })),
    [busy, wait] = useState(false),
    [saved, mark] = useState("");
  const editor = useRef(),
    form = useRef(),
    queue = useRef(Promise.resolve()),
    noteId = useRef(row?.id),
    dirty = useRef(false);
  function change(k, x) {
    dirty.current = true;
    set((o) => ({ ...o, [k]: x }));
  }
  function field(k, label, t = "text", required = false, props = {}) {
    const opts = Array.isArray(t),
      Tag = opts ? "select" : t === "area" ? "textarea" : "input";
    return (
      <label className={["area", "checkbox"].includes(t) ? "full" : ""}>
        {t !== "checkbox" && label}
        {required && " *"}
        <Tag
          type={opts ? undefined : t}
          maxLength={t === "area" ? 5000 : 100}
          required={required}
          value={v[k] ?? ""}
          checked={t === "checkbox" ? !!v[k] : undefined}
          onChange={(e) =>
            change(
              k,
              t === "checkbox"
                ? e.target.checked
                : t === "number" || k === "bookId"
                  ? e.target.value === ""
                    ? null
                    : +e.target.value
                  : t === "date"
                    ? e.target.value || null
                    : e.target.value,
            )
          }
          {...props}
        >
          {opts
            ? t.map((x) => (
                <option key={x.id ?? x} value={x.id ?? x}>
                  {x.title ?? x}
                </option>
              ))
            : undefined}
        </Tag>
        {t === "checkbox" && label}
      </label>
    );
  }
  const num = (k, label, req = false, min = 1, max = 1000000) =>
    field(k, label, "number", req, { min, max, step: 1 });
  function saveNote() {
    const payload = { ...v };
    queue.current = queue.current
      .catch(() => {})
      .then(async () => {
        let id = noteId.current;
        const r = await api({
          method: id ? "put" : "post",
          url: id ? "/notes/" + id : "/books/" + payload.bookId + "/notes",
          data: payload,
        });
        noteId.current = r.data.id;
        mark("Saved");
        await refresh(true);
      });
    return queue.current;
  }
  useEffect(() => {
    if (
      type !== "note" ||
      !dirty.current ||
      !v.title?.trim() ||
      !v.body?.trim()
    )
      return;
    mark("Saving…");
    let timer = setTimeout(() => saveNote().catch((e) => mark(fail(e))), 900);
    return () => clearTimeout(timer);
  }, [v]);
  useEffect(() => {
    if (editor.current) editor.current.innerHTML = clean(row?.body || "");
    if (!inline) form.current?.querySelector("input,select")?.focus();
  }, []);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    wait(true);
    if (type === "note") {
      if (!v.body?.trim()) {
        mark("Write a note first");
        wait(false);
        return;
      }
      try {
        await saveNote();
        open(null);
      } catch (e) {
        mark(fail(e));
      } finally {
        wait(false);
      }
      return;
    }
    let fixed =
      type === "review"
        ? "/books/" + book.id + "/review"
        : type === "settings"
          ? "/settings"
          : null;
    let ok = await mutate(
      row || fixed ? "put" : "post",
      fixed || "/" + paths[type] + (row ? "/" + row.id : ""),
      v,
    );
    if (ok && inline && type === "book") go("/books/" + ok.id);
    wait(false);
  }
  function upload(file) {
    if (!file) return;
    if (
      file.size > 1100000 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    ) {
      toastMsg("Use JPEG, WebP or PNG under 1.1 MB");
      return;
    }
    let r = new FileReader();
    r.onload = () => change("cover", r.result);
    r.readAsDataURL(file);
  }
  let selected = books.find((b) => b.id === v.bookId);
  function close() {
    if (type === "note" && dirty.current && v.title?.trim() && v.body?.trim()) {
      submit({ preventDefault() {} });
      return;
    }
    open(null);
  }
  const readBody = () => {
    let el = editor.current;
    el.querySelectorAll("span[style]").forEach((span) => {
      if (span.style.backgroundColor) {
        let m = document.createElement("mark");
        m.innerHTML = span.innerHTML;
        span.replaceWith(m);
      }
    });
    change("body", clean(el.innerHTML));
  };
  return (
    <form
      ref={form}
      className="panel editor"
      onSubmit={submit}
      role={inline ? undefined : "dialog"}
      aria-modal={!inline || undefined}
    >
      <div className="row">
        <h2 className="grow">
          {["settings", "review"].includes(type)
            ? titles[type]
            : type === "log" && !row
              ? "Log today’s reading"
              : (row ? "Edit " : "Add ") + titles[type]}
        </h2>
        {!inline && (
          <button
            className="icon"
            aria-label="Close"
            type="button"
            onClick={close}
          >
            <X />
          </button>
        )}
      </div>
      <div className="fields">
        {["log", "action", "note"].includes(type) &&
          field("bookId", "Book", books, true, {
            disabled: type === "note" && (!!row || (dirty.current && !!v.body)),
          })}
        {type === "book" && (
          <>
            {field("title", "Book name", "text", true, {
              maxLength: 200,
              pattern: ".*\\S.*",
            })}
            {field("author", "Author", "text", true, {
              maxLength: 180,
              pattern: ".*\\S.*",
            })}
            {num("pages", "Total pages", true)}
            {num("days", "Days to finish (min. 5)", true, 5, 36500)}
            {field("startDate", "Start date", "date", true, {
              min: "1900-01-01",
              max: "9899-12-31",
            })}
            {field("category", "Category")}
            {v.days >= 5 && v.days <= 36500 && v.pages > 0 && v.startDate && (
              <div className="hint full">
                Finish by{" "}
                {fmt(add(v.startDate, v.days - 1), { dateStyle: "medium" })} ·{" "}
                {Math.ceil(v.pages / v.days)} pages per day
              </div>
            )}
            {field("purchased", "Purchase date", "date", false, { max: today })}
            <label>
              Cover image
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => upload(e.target.files[0])}
              />
            </label>
            {v.cover && (
              <button type="button" onClick={() => change("cover", null)}>
                Remove cover
              </button>
            )}
            {field("reason", "Why are you reading this?", "area")}
            {field("goal", "Personal reading goal", "area")}
            {field("paused", "Pause reading plan", "checkbox")}
          </>
        )}
        {type === "log" && (
          <>
            {field("date", "Reading date", "date", true, {
              max: today,
              min: selected?.startDate,
            })}
            {num(
              "pages",
              "Pages read",
              true,
              1,
              (selected?.remaining || 0) +
                (row?.bookId === v.bookId ? row.pages : 0),
            )}
            {num("minutes", "Minutes", false, 1, 1440)}
            {num("firstPage", "Starting page", false, 1, selected?.pages)}
            {num("lastPage", "Ending page", false, 1, selected?.pages)}
            <small className="full">
              {selected?.remaining} pages remaining · {selected?.revised} per
              day to finish
            </small>
            {field("summary", "Today’s learning", "area")}
            {field("notes", "Personal notes", "area")}
            {field("quote", "Favorite quote", "area")}
          </>
        )}
        {type === "settings" && (
          <>
            <p className="full">{profile.email}</p>
            {field("name", "Display name", "text", true)}
            {field(
              "zone",
              "Time zone",
              [
                ...new Set([
                  "Asia/Kolkata",
                  "UTC",
                  ...Intl.supportedValuesOf("timeZone"),
                ]),
              ],
              true,
            )}
            {field(
              "enabled",
              "Enable in-app reminders and completion alerts",
              "checkbox",
            )}
            {field("reminderTime", "Daily reminder time", "time", true)}
            {field(
              "emailAlerts",
              "Also email me when SMTP is available",
              "checkbox",
            )}
          </>
        )}
        {type === "action" && (
          <>
            {field(
              "status",
              "Status",
              ["Pending", "In Progress", "Applied"],
              true,
            )}
            {field("lesson", "What did I learn?", "area", true)}
            {field("importance", "Why does it matter?", "area")}
            {field("application", "How can I apply it?", "area")}
            {field("step", "Next action", "area")}
            {field("targetDate", "Target date", "date")}
            {field("reflection", "Reflection", "area")}
          </>
        )}
        {type === "review" && (
          <>
            <div className="hint full">
              {book.title} · {new Set(book.list.map((l) => l.date)).size} days ·{" "}
              {sum(book.list, "minutes")} min · {book.read} pages ·{" "}
              {notes.filter((n) => n.bookId === book.id).length} notes
            </div>
            {num("rating", "Rating out of 5", true, 1, 5)}
            {field("review", "Final review", "area")}
            {field("lesson", "Most valuable lesson", "area")}
            {field("recommend", "I recommend this book", "checkbox")}
            {field("influence", "How has it influenced your life?", "area")}
          </>
        )}
        {type === "note" && (
          <>
            {field("kind", "Type", kinds, true)}
            {field("title", "Title, chapter or page", "text", true, {
              maxLength: 220,
            })}
            <div className="full">
              <div className="row toolbar">
                {[
                  ["B", "bold"],
                  ["I", "italic"],
                  ["U", "underline"],
                  ["H", "formatBlock", "h3"],
                  ["• List", "insertUnorderedList"],
                  ["1. List", "insertOrderedList"],
                  ["Highlight", "hiliteColor", "#ffe284"],
                ].map(([name, c, val]) => (
                  <button
                    type="button"
                    key={c}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      editor.current.focus();
                      document.execCommand(c, false, val);
                      readBody();
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div
                className="rich inputArea"
                role="textbox"
                aria-label="Note body"
                contentEditable
                onPaste={(e) => {
                  e.preventDefault();
                  document.execCommand(
                    "insertText",
                    false,
                    e.clipboardData.getData("text/plain"),
                  );
                }}
                onDrop={(e) => e.preventDefault()}
                ref={editor}
                onInput={readBody}
              />
              <small>
                {saved || "Auto-saves after you enter a title and text"}
              </small>
            </div>
          </>
        )}
      </div>
      <button className="primary" disabled={busy}>
        <Check size={17} />
        {busy
          ? "Saving…"
          : type === "book" && !row
            ? "Add book"
            : "Save " +
              (type === "settings" ? "settings" : titles[type].toLowerCase())}
      </button>
    </form>
  );
}
function Controls({ type, row }) {
  const { open, mutate } = useApp(),
    go = useNavigate();
  return (
    <div className="row controls">
      <button title="Edit" onClick={() => open({ type, row })}>
        <Pencil />
      </button>
      <button
        title="Delete"
        onClick={async () => {
          if (
            confirm(
              "Delete this " +
                titles[type] +
                (type === "book"
                  ? " and all its reading history, notes and actions"
                  : "") +
                "?",
            ) &&
            (await mutate(
              "delete",
              "/" + paths[type] + "/" + row.id,
              null,
              "Deleted",
            )) &&
            type === "book"
          )
            go("/books");
        }}
      >
        <Trash2 />
      </button>
    </div>
  );
}
export function Add({ type, book, label }) {
  let { books, open } = useApp();
  return !books.length ||
    type === "book" ||
    (type === "log" && books.every((b) => !b.remaining)) ? (
    <Link className="primary" to="/add">
      <Plus />
      Add book
    </Link>
  ) : (
    <button
      className="primary"
      onClick={() =>
        open({
          type,
          book:
            book || (type === "log" ? books.find((b) => b.remaining) : null),
        })
      }
    >
      <Plus />
      {label || "Add " + titles[type]}
    </button>
  );
}
export function Progress({ value }) {
  return (
    <div className="track">
      <div style={{ width: Math.min(100, value) + "%" }} />
    </div>
  );
}
export function BookCard({ b }) {
  return (
    <article className="book">
      <Link to={"/books/" + b.id} className="row">
        <div className="volume" aria-hidden="true">
          {b.cover ? (
            <img className="cover" src={b.cover} alt="" />
          ) : (
            <div className={"cover c" + (b.id % 4)}>
              <Feather />
              {b.title}
            </div>
          )}
        </div>
        <div className="grow min-w-0">
          <small>{b.status}</small>
          <h3>{b.title}</h3>
          <p>{b.author}</p>
          <strong>
            {b.read} / {b.pages} pages · {b.progress}%
          </strong>
          <Progress value={b.progress} />
        </div>
      </Link>
      <p>
        {b.remaining} left · {b.left} days · {b.daily} pages/day
      </p>
      <div className="row">
        <small className="grow">
          Due {fmt(b.deadline, { dateStyle: "medium" })}
        </small>
        <Controls row={b} type="book" />
      </div>
    </article>
  );
}
export function Books() {
  const { books } = useApp(),
    [query, q] = useState(""),
    [sort, s] = useState("Newest"),
    [status, set] = useState("All Books");
  let list = books
    .filter(
      (b) =>
        (status === "All Books" || status === b.status) &&
        [b.title, b.author, b.category]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Title"
        ? a.title.localeCompare(b.title)
        : sort === "Deadline"
          ? a.deadline.localeCompare(b.deadline)
          : sort === "Progress"
            ? b.progress - a.progress
            : b.id - a.id,
    );
  return (
    <>
      <Title title="My Books" type="book" />
      <div className="filters">
        <input
          type="search"
          placeholder="Search books or categories"
          onChange={(e) => q(e.target.value)}
        />
        <select aria-label="Filter" onChange={(e) => set(e.target.value)}>
          {[
            "All Books",
            "Currently Reading",
            "Completed",
            "Overdue",
            "Paused",
            "Planned",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select aria-label="Sort" onChange={(e) => s(e.target.value)}>
          {["Newest", "Title", "Deadline", "Progress"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {list.length ? (
        <div className="cards">
          {list.map((b) => (
            <BookCard key={b.id} b={b} />
          ))}
        </div>
      ) : (
        <Empty
          text={
            books.length
              ? "No matching books"
              : "Your shelf is ready for its first book."
          }
        />
      )}
    </>
  );
}
function Title({ title, type, book }) {
  return (
    <div className="row section">
      <h2 className="grow">{title}</h2>
      <Add type={type} book={book} />
    </div>
  );
}
export function Empty({ text }) {
  return (
    <article className="empty">
      <BookOpen />
      <p>{text}</p>
    </article>
  );
}
export function Sessions({ list }) {
  const { find } = useApp();
  return list.length ? (
    list.map((l) => (
      <article key={l.id}>
        <div className="row">
          <h3 className="grow">{find(l.bookId)?.title}</h3>
          <Controls type="log" row={l} />
        </div>
        <small>
          {l.date} · {l.pages} pages · {l.minutes || 0} min
        </small>
        <p>{l.summary}</p>
        <p>{l.notes}</p>
        {l.quote && <blockquote>“{l.quote}”</blockquote>}
      </article>
    ))
  ) : (
    <Empty text="No sessions yet." />
  );
}
export function Daily() {
  let { logs } = useApp();
  return (
    <>
      <Title type="log" title="Daily Reading" />
      <Sessions list={[...logs].sort((a, b) => b.date.localeCompare(a.date))} />
    </>
  );
}
export function Actions() {
  let { actions, find } = useApp();
  return (
    <>
      <Title type="action" title="Apply What You Learn" />
      {actions.length ? (
        actions.map((a) => (
          <article key={a.id}>
            <div className="row">
              <small className="grow">
                {a.status} · {find(a.bookId)?.title} {a.targetDate}
              </small>
              <Controls type="action" row={a} />
            </div>
            <h3>{a.lesson}</h3>
            <p>{a.importance}</p>
            <p>{a.application}</p>
            <strong>{a.step}</strong>
            <p>{a.reflection}</p>
          </article>
        ))
      ) : (
        <Empty text="Turn a lesson into your first real-world action." />
      )}
    </>
  );
}
export function Notes({ book }) {
  const { notes, find, mutate, books } = useApp(),
    [query, q] = useState(""),
    [filter, set] = useState("All"),
    [id, choose] = useState("");
  const list = notes
    .filter(
      (n) =>
        (!book || book.id === n.bookId) &&
        (!id || +id === n.bookId) &&
        (filter === "All" ||
          filter === n.kind ||
          (filter === "Bookmarked" && n.bookmarked) ||
          (filter === "Pinned" && n.pinned)) &&
        [n.title, n.body, find(n.bookId)?.title]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) => +b.pinned - +a.pinned);
  return (
    <section className="journal">
      <Title
        type="note"
        title={book ? book.title + " · Notes" : "My Notes"}
        book={book || find(id)}
      />
      <div className="filters">
        <input
          type="search"
          placeholder="Search notes"
          onChange={(e) => q(e.target.value)}
        />
        {!book && (
          <select aria-label="Book" onChange={(e) => choose(e.target.value)}>
            <option value="">All books</option>
            {books.map((b) => (
              <option value={b.id} key={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        )}
        <select aria-label="Note type" onChange={(e) => set(e.target.value)}>
          {["All", "Pinned", "Bookmarked", ...kinds].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <button onClick={() => window.print()}>
          <Download />
          Save as PDF
        </button>
      </div>
      {list.length ? (
        list.map((n) => (
          <article key={n.id}>
            <div className="row">
              <small className="grow">
                {find(n.bookId)?.title} · {n.kind}
              </small>
              {[
                ["pinned", Pin],
                ["bookmarked", Bookmark],
              ].map(([k, Icon]) => (
                <button
                  key={k}
                  title={k}
                  onClick={() =>
                    mutate("put", "/notes/" + n.id, { ...n, [k]: !n[k] })
                  }
                >
                  <Icon fill={n[k] ? "currentColor" : "none"} />
                </button>
              ))}
              <Controls type="note" row={n} />
            </div>
            <h3>{n.title}</h3>
            <div
              className="rich"
              dangerouslySetInnerHTML={{ __html: clean(n.body) }}
            />
          </article>
        ))
      ) : (
        <Empty text="No notes here yet. Capture an idea worth remembering." />
      )}
    </section>
  );
}
export function Detail() {
  let { find, reviews, open } = useApp(),
    b = find(useParams().id);
  if (!b) return <Empty text="Book not found" />;
  let review = reviews.find((r) => r.bookId === b.id);
  return (
    <>
      <div className="noPrint">
        <BookCard b={b} />
        <article>
          <p>
            {b.category} · Started {b.startDate}
          </p>
          <p>{b.reason}</p>
          <p>{b.goal}</p>
          {b.remaining ? (
            <Add book={b} type="log" />
          ) : (
            <>
              <h3>
                Completed · {new Set(b.list.map((l) => l.date)).size} reading
                day(s) · {sum(b.list, "minutes")} min · {b.read} pages
              </h3>
              {review && (
                <p>
                  {review.rating}/5 · {review.review}
                </p>
              )}
              <button
                className="primary"
                onClick={() => open({ type: "review", book: b, row: review })}
              >
                Book review
              </button>
            </>
          )}
        </article>
      </div>
      <Notes book={b} />
      <div className="noPrint">
        <h2>Reading sessions</h2>
        <Sessions list={b.list} />
      </div>
    </>
  );
}
