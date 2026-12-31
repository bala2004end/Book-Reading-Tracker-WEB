package app;

import jakarta.validation.Valid;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Transactional
class Api {

  @Autowired
  Library lib;

  Account account() {
    Jwt jwt = (Jwt) SecurityContextHolder.getContext()
      .getAuthentication()
      .getPrincipal();
    var a = lib.accounts
      .lock(Long.valueOf(jwt.getSubject()))
      .orElseThrow(Denied::new);
    if (
      !a.version
        .toString()
        .equals(String.valueOf(jwt.getClaimAsString("version")))
    ) throw new Denied();
    return a;
  }

  Long user() {
    return account().id;
  }

  @PostMapping("/auth/logout")
  void logout() {
    account().version++;
  }

  @GetMapping("/dashboard")
  Map<String, Object> dashboard() {
    var a = account();
    Long u = a.id;
    lib.reconcile(u);
    var d = new LinkedHashMap<String, Object>();
    d.put("profile", a);
    d.put("today", lib.today(u));
    d.put("settings", lib.settings(u));
    d.put("books", lib.all(lib.books, u));
    d.put("logs", lib.all(lib.sessions, u));
    d.put("notes", lib.all(lib.notes, u));
    d.put("actions", lib.all(lib.actions, u));
    d.put("reviews", lib.all(lib.reviews, u));
    d.put("notifications", lib.all(lib.notices, u));
    d.put("streak", lib.all(lib.streaks, u).getFirst());
    d.put("activity", lib.all(lib.activity, u));
    d.put("badges", lib.badges.findAll());
    d.put("awards", lib.all(lib.awards, u));
    return d;
  }

  @GetMapping("/books")
  List<Book> books() {
    return lib.all(lib.books, user());
  }

  @DeleteMapping("/books/{id}")
  void deleteBook(@PathVariable Long id) {
    lib.remove(lib.books, user(), id);
  }

  @PostMapping("/books")
  Book addBook(@Valid @RequestBody BookInput i) {
    return editBook(null, i);
  }

  @PutMapping("/books/{id}")
  Book editBook(@PathVariable Long id, @Valid @RequestBody BookInput i) {
    Long u = user();
    return lib.book(u, id, i);
  }

  @GetMapping("/reading-logs")
  List<Session> sessions() {
    return lib.all(lib.sessions, user());
  }

  @DeleteMapping("/reading-logs/{id}")
  void deleteSession(@PathVariable Long id) {
    lib.remove(lib.sessions, user(), id);
  }

  @PostMapping("/reading-logs")
  Session addSession(@Valid @RequestBody SessionInput i) {
    return editSession(null, i);
  }

  @PutMapping("/reading-logs/{id}")
  Session editSession(
    @PathVariable Long id,
    @Valid @RequestBody SessionInput i
  ) {
    Long u = user();
    return lib.log(u, id, i);
  }

  @GetMapping("/notes")
  List<Note> notes() {
    return lib.all(lib.notes, user());
  }

  @DeleteMapping("/notes/{id}")
  void deleteNote(@PathVariable Long id) {
    lib.remove(lib.notes, user(), id);
  }

  @PutMapping("/notes/{id}")
  Note editNote(@PathVariable Long id, @Valid @RequestBody NoteInput i) {
    Long u = user();
    return writeNote(u, lib.get(lib.notes, u, id), i);
  }

  @GetMapping("/learning-actions")
  List<Action> actions() {
    return lib.all(lib.actions, user());
  }

  @DeleteMapping("/learning-actions/{id}")
  void deleteAction(@PathVariable Long id) {
    lib.remove(lib.actions, user(), id);
  }

  @PostMapping("/learning-actions")
  Action addAction(@Valid @RequestBody ActionInput i) {
    return editAction(null, i);
  }

  @PutMapping("/learning-actions/{id}")
  Action editAction(@PathVariable Long id, @Valid @RequestBody ActionInput i) {
    Long u = user();
    lib.get(lib.books, u, i.bookId());
    Library.require(
      i.targetDate() == null ||
        (i.targetDate().getYear() >= 1000 && i.targetDate().getYear() <= 9999),
      "Check target date"
    );
    var a = id == null ? new Action() : lib.get(lib.actions, u, id);
    a.bookId = i.bookId();
    a.status = i.status();
    a.lesson = i.lesson();
    a.step = i.step();
    a.importance = i.importance();
    a.reflection = i.reflection();
    a.application = i.application();
    a.targetDate = i.targetDate();
    return lib.save(lib.actions, u, a);
  }

  @GetMapping("/books/{id}")
  Book one(@PathVariable Long id) {
    return lib.get(lib.books, user(), id);
  }

  @GetMapping("/reading-logs/book/{bookId}")
  List<Session> history(@PathVariable Long bookId) {
    var u = user();
    lib.get(lib.books, u, bookId);
    return lib.history(u, bookId);
  }

  @GetMapping("/books/{bookId}/notes")
  List<Note> bookNotes(@PathVariable Long bookId) {
    var u = user();
    lib.get(lib.books, u, bookId);
    return lib
      .all(lib.notes, u)
      .stream()
      .filter(n -> n.bookId.equals(bookId))
      .toList();
  }

  @PostMapping("/books/{bookId}/notes")
  Note addNote(@PathVariable Long bookId, @Valid @RequestBody NoteInput i) {
    var u = user();
    var n = new Note();
    n.bookId = lib.get(lib.books, u, bookId).id;
    return writeNote(u, n, i);
  }

  Note writeNote(Long u, Note n, NoteInput i) {
    n.title = i.title();
    n.body = i.body();
    n.kind = i.kind();
    n.pinned = i.pinned();
    n.bookmarked = i.bookmarked();
    return lib.save(lib.notes, u, n);
  }

  @GetMapping("/reviews")
  List<Review> reviews() {
    return lib.all(lib.reviews, user());
  }

  @PutMapping("/books/{id}/review")
  Review review(@PathVariable Long id, @Valid @RequestBody ReviewInput i) {
    var u = user();
    var b = lib.get(lib.books, u, id);
    Library.require(
      lib
        .history(u, id)
        .stream()
        .mapToInt(l -> l.pages)
        .sum() == b.pages,
      "Finish this book first"
    );
    var r = lib
      .all(lib.reviews, u)
      .stream()
      .filter(x -> x.bookId.equals(id))
      .findFirst()
      .orElseGet(Review::new);
    r.bookId = id;
    r.rating = i.rating();
    r.lesson = i.lesson();
    r.review = i.review();
    r.influence = i.influence();
    r.recommend = i.recommend();
    return lib.save(lib.reviews, u, r);
  }

  @GetMapping("/settings")
  Prefs settings() {
    return lib.settings(user());
  }

  @PutMapping("/settings")
  Prefs settings(@Valid @RequestBody SettingsInput i) {
    var a = account();
    var p = lib.settings(a.id);
    a.name = i.name().trim();
    p.zone = ZoneId.of(i.zone()).getId();
    p.reminderTime = LocalTime.parse(i.reminderTime()).toString();
    p.enabled = i.enabled();
    p.emailAlerts = i.emailAlerts();
    return lib.save(lib.prefs, a.id, p);
  }

  @GetMapping("/notifications")
  List<Notice> notifications() {
    return lib.all(lib.notices, user());
  }

  @PutMapping("/notifications/{id}")
  Notice seen(@PathVariable Long id) {
    var n = lib.get(lib.notices, user(), id);
    n.seen = true;
    return n;
  }

  @GetMapping("/achievements")
  Map<String, Object> achievements() {
    return Map.of(
      "awards",
      lib.all(lib.awards, user()),
      "badges",
      lib.badges.findAll()
    );
  }

  @GetMapping("/streaks")
  Streak streak() {
    var u = user();
    lib.reconcile(u);
    return lib.all(lib.streaks, u).getFirst();
  }

  @GetMapping("/analytics/heatmap")
  List<Activity> days() {
    return lib.all(lib.activity, user());
  }

  @GetMapping("/analytics/weekly")
  Map<LocalDate, Integer> weeks() {
    return days()
      .stream()
      .collect(
        Collectors.groupingBy(
          a -> a.date.with(DayOfWeek.MONDAY),
          Collectors.summingInt(a -> a.pages)
        )
      );
  }

  @GetMapping("/analytics/monthly")
  Map<YearMonth, Integer> months() {
    return days()
      .stream()
      .collect(
        Collectors.groupingBy(
          a -> YearMonth.from(a.date),
          Collectors.summingInt(a -> a.pages)
        )
      );
  }
}
