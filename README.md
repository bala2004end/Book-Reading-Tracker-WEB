# ReadQuest — Read. Learn. Grow.

ReadQuest tracks physical books. The React client talks to an authenticated Spring Boot REST API. Flyway owns the MySQL schema. No demo records are loaded.

## Start with Docker Compose

Install Docker with Compose. Copy `.env.example` to `.env` unless one already exists. Set DB_PASSWORD and JWT_SECRET to independent random values. Generate each with `openssl rand -hex 32`. Keep the file private. Compose uses the internal database URL and persists MySQL in the mysql_data volume.

```sh
docker compose up --build -d
docker compose logs -f api
```

Wait for the API to start and open http://localhost:8081. Register with a name, email and password. Swagger UI runs at http://localhost:8080/swagger-ui/index.html. Stop with `docker compose down`. Removing the volume destroys the library. Stop any standalone backend on port 8080 first.

## Native development

Use JDK 25, Maven 3.9, Node 24 and MySQL 8.0.46 or 8.4. Check that both `java -version` and `mvn -version` show Java 25. Create databases readquest and rqtest, and a dedicated local user with migration and data privileges on those two databases only. Use different credentials for live systems. Populate .env as above and check the JDBC addresses. The example disables transport encryption for local development only.

With an exported environment, run these commands from the project root in separate terminals.

```sh
mvn -f backend/pom.xml spring-boot:run
```

```sh
cd frontend
npm ci
npm run dev
```

In PowerShell the following loads the simple KEY=value files used here into the current session.

```powershell
Get-Content .env | ForEach-Object {
  if ($_ -match '^([A-Z_]+)=(.*)$') { Set-Item "Env:$($Matches[1])" $Matches[2] }
}
```

Vite serves http://localhost:5173 and proxies /api to port 8080. Keep backend secrets in the root .env. For a separate API host, copy frontend/.env.example to frontend/.env and set VITE_API_URL to its HTTPS URL ending in /api. Only public values belong in VITE_*. Set WEB_ORIGIN to the exact client origin without a trailing slash.

For this Windows workspace, if the separate local .local/mysql directory already exists and its instance is stopped, the following command resumes it in a dedicated terminal. Do not rerun initialization. The ignored .local directory contains private server files. Keep it and .env outside any deployment or shared archive.

```powershell
mysqld --no-defaults --datadir=E:/BOOK_READ/.local/mysql --port=33317 --bind-address=127.0.0.1 --mysqlx=OFF --console
```

## Tests and API

* Set TEST_DB_URL to a dedicated disposable MySQL database using the same app credentials. The integration suite applies migrations and creates accounts. Run `mvn -f backend/pom.xml clean verify` with the native server stopped.
* From `frontend/`, run `npm run build` to produce frontend/dist. For the browser test start both services against a development database, install Chrome and run `npx playwright test --output=.local/pw` from frontend/. This creates a random reader and saves screenshots in frontend/.local.
* [OpenAPI](docs/openapi.json) and [Postman](docs/ReadQuest.postman_collection.json) are generated with `node scripts/docs.mjs` against the running API. Set collection variables email and password. Run register or login first to capture the token, then create a book to populate bookId. Create sessions and notes before using their edit routes. Set notificationId from GET /api/notifications. Review requires a completed book. DELETE removes records permanently.
* JWTs expire after eight hours. The browser stores the bearer token in session storage. Logout increments an account token version and signs out all sessions. Passwords use BCrypt. Account locks serialize writes per reader and composite foreign keys enforce book ownership.
* Frontend modules are under frontend/src. The API, request records, persistence models, service and scheduler live in backend/src/main/java/app. Migration files are under backend/src/main/resources/db/migration.

## Reading rules

Registration requires a name, email and a matching password confirmation. New passwords require at least eight characters, including uppercase and lowercase letters, a digit and a symbol. The maximum is 72 UTF-8 bytes. Existing readers can still sign in with their current password.

The starting date counts as day one. A ten-day plan starting May 1 is due May 10. Original pace rounds pages divided by days upward. Daily goals use remaining pages at the start of each local date divided by remaining days, with one day for overdue books. The pace view updates after each session. The calendar reconstructs historical goals from the current plan. Changing the plan or pausing it can change earlier goal indicators.

A reading date belongs to the configured timezone, initially Asia/Kolkata. The service counts one credit per distinct date across books and subtracts one per fully elapsed missed day, down to zero. No penalty applies before the first log. Login, changes, dashboard access and scheduled checks reconcile the history. Edits can change the computed historical maximum. Badges already earned remain unlocked. Five saved notes earn Knowledge Collector and an Applied action earns Real-Life Learner.

Use the note title for chapter, page or vocabulary references. The editor auto-saves after a title and content are present. Filter a book's notes and select Save as PDF, then choose the PDF destination in the browser print dialog. JPEG, PNG and WebP uploads up to 1.1 MB are stored with books. The dashboard loads the personal library together, including covers. For large collections, paginate the responses and move images to dedicated storage before scaling.

## Hosting

1. Provision persistent MySQL with backups and a private network or verified TLS. Set DB_URL to the provider's JDBC address. For a public connection configure sslMode=VERIFY_IDENTITY and the provider trust chain. Run migrations on a staging copy first.
2. Push the project without .env, .local, target or node_modules to your chosen private repository. On Railway or Render create a Docker web service with root directory backend and Dockerfile at that root. Configure DB_URL, DB_USER, DB_PASSWORD, JWT_SECRET and WEB_ORIGIN. The server listens on PORT or 8080. Keep one always-on instance so scheduled work runs between visits. Restrict public API documentation and configure edge rate limits on auth routes. For private docs set SPRINGDOC_API_DOCS_ENABLED=false and SPRINGDOC_SWAGGER_UI_ENABLED=false. Check logs for migration success and verify unauthenticated GET /api/dashboard returns 401.
3. In Vercel set the Root Directory to `frontend` with the Vite preset, npm ci, npm run build and output dist. Set VITE_API_URL to the deployed API origin plus /api. Redeploy after changing that value. Set WEB_ORIGIN on the Java service to the final HTTPS frontend origin. frontend/vercel.json supports deep links.
4. Optional outbound email uses SMTP_HOST, SMTP_PORT (default 587), SMTP_USER, SMTP_PASSWORD and SMTP_FROM with authenticated STARTTLS. Enable email and set a local reminder time in Settings. Use a verified sender and test delivery. The in-app scheduler polls every minute. Failed deliveries are retried and can be duplicated after transport failures. Use a single mail worker.
5. Verify registration, ownership isolation, note saving, history edits, completion, local midnight and restore from backup before accepting production traffic. Monitor failures and resource usage. The Compose nginx deployment binds to localhost and is intended for local verification.
