import { mkdir, writeFile } from "node:fs/promises";
const spec = await (await fetch("http://127.0.0.1:8080/v3/api-docs")).json();
await mkdir("docs", { recursive: true });
const sample = {
  auth: { email: "{{email}}", name: "Reader", password: "{{password}}" },
  books: {
    title: "Atomic Habits",
    author: "James Clear",
    pages: 320,
    days: 10,
    startDate: "2026-01-01",
  },
  "reading-logs": {
    bookId: "{{bookId}}",
    pages: 32,
    date: "2026-01-01",
    minutes: 20,
  },
  notes: { title: "Chapter one", kind: "Chapter", body: "<b>My takeaway</b>" },
  review: { rating: 5, recommend: true, review: "My thoughts" },
  "learning-actions": {
    bookId: "{{bookId}}",
    lesson: "Practice daily",
    status: "Pending",
  },
  settings: {
    name: "Reader",
    zone: "Asia/Kolkata",
    enabled: true,
    reminderTime: "19:00",
  },
};
const item = [];
for (const [url, methods] of Object.entries(spec.paths)) {
  for (const [verb, operation] of Object.entries(methods)) {
    const path = url.split("/")[2],
      name = url.includes("/notes")
        ? "notes"
        : url.includes("/review")
          ? "review"
          : path;
    const id = {
      books: "bookId",
      notes: "noteId",
      "reading-logs": "sessionId",
      "learning-actions": "actionId",
      notifications: "notificationId",
    }[path];
    const request = {
      method: verb.toUpperCase(),
      url: "{{baseUrl}}" + url.replace(/\{(bookId|id)\}/g, "{{" + id + "}}"),
      header: [],
    };
    if (operation.requestBody) {
      request.body = {
        mode: "raw",
        raw: JSON.stringify(sample[name], null, 2),
      };
      request.header.push({ key: "Content-Type", value: "application/json" });
    }
    const entry = { name: request.method + " " + url, request };
    if (path === "auth" && !url.endsWith("logout")) {
      request.auth = { type: "noauth" };
      entry.event = [
        {
          listen: "test",
          script: {
            exec: [
              "if(pm.response.code===200) pm.collectionVariables.set('token',pm.response.json().token)",
            ],
          },
        },
      ];
    } else if (verb === "post" && id)
      entry.event = [
        {
          listen: "test",
          script: {
            exec: [
              "if(pm.response.code===200) pm.collectionVariables.set('" +
                (name === "notes" ? "noteId" : id) +
                "',pm.response.json().id)",
            ],
          },
        },
      ];
    item.push(entry);
  }
}
const collection = {
  info: {
    name: "ReadQuest",
    schema:
      "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  auth: {
    type: "bearer",
    bearer: [{ key: "token", value: "{{token}}", type: "string" }],
  },
  variable: [
    "baseUrl",
    "email",
    "password",
    "token",
    "bookId",
    "sessionId",
    "noteId",
    "actionId",
    "notificationId",
  ].map((key) => ({
    key,
    value: key === "baseUrl" ? "http://localhost:8080" : "",
  })),
  item,
};
await writeFile(
  "docs/ReadQuest.postman_collection.json",
  JSON.stringify(collection, null, 2),
);
await writeFile("docs/openapi.json", JSON.stringify(spec, null, 2));
