package app;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class Library {

  @Autowired
  AccountRepo accounts;

  @Autowired
  BookRepo books;

  @Autowired
  SessionRepo sessions;

  @Autowired
  NoteRepo notes;

  @Autowired
  ReviewRepo reviews;

  @Autowired
  PrefsRepo prefs;

  @Autowired
  ActionRepo actions;

  @Autowired
  NoticeRepo notices;

  @Autowired
  StreakRepo streaks;

  @Autowired
  ActivityRepo activity;

  @Autowired
  AwardRepo awards;

  @Autowired
  BadgeRepo badges;

  <T extends Owned> T get(Shelf<T> repo, Long user, Long id) {
    return repo.findByIdAndUserId(id, user).orElseThrow(Missing::new);
  }

  <T extends Owned> List<T> all(Shelf<T> repo, Long user) {
    return repo.findByUserIdOrderByIdDesc(user);
  }

  <T extends Owned> T save(Shelf<T> repo, Long u, T row) {
    row.userId = u;
    repo.saveAndFlush(row);
    reconcile(u);
    return row;
  }

  void remove(Shelf<? extends Owned> repo, Long u, Long id) {
    get(repo, u, id);
    repo.deleteById(id);
    repo.flush();
    reconcile(u);
  }

  Prefs settings(Long u) {
    return all(prefs, u).getFirst();
  }

  LocalDate today(Long u) {
    return LocalDate.now(ZoneId.of(settings(u).zone));
  }

  List<Session> history(Long u, Long book) {
    return all(sessions, u)
      .stream()
      .filter(l -> l.bookId.equals(book))
      .toList();
  }

  static void require(boolean ok, String msg) {
    if (!ok) throw new IllegalArgumentException(msg);
  }

  Book book(Long u, Long id, BookInput i) {
    Book b = id == null ? new Book() : get(books, u, id);
    var logs = history(u, id);
    require(
      logs
        .stream()
        .mapToInt(l -> l.pages)
        .sum() <= i.pages() &&
        logs
          .stream()
          .noneMatch(
            l ->
              l.date.isBefore(i.startDate()) ||
              tooHigh(l.lastPage, i.pages()) ||
              tooHigh(l.firstPage, i.pages())
          ),
      "Existing sessions conflict with this plan"
    );
    require(
      i.startDate().getYear() >= 1900 && i.startDate().getYear() < 9900,
      "Check start date"
    );
    require(
      i.purchased() == null ||
        (!i.purchased().isAfter(today(u)) && i.purchased().getYear() >= 1000),
      "Check purchase date"
    );
    if (i.cover() != null && !i.cover().isEmpty()) require(
      i.cover().matches("data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*"),
      "Use a PNG, JPEG or WebP cover"
    );
    b.title = i.title().trim();
    b.author = i.author().trim();
    b.days = i.days();
    b.pages = i.pages();
    b.startDate = i.startDate();
    b.category = i.category();
    b.reason = i.reason();
    b.goal = i.goal();
    b.paused = i.paused();
    b.purchased = i.purchased();
    b.cover = i.cover();
    return save(books, u, b);
  }

  static boolean tooHigh(Integer p, int limit) {
    return p != null && p > limit;
  }

  Session log(Long u, Long id, SessionInput i) {
    var b = get(books, u, i.bookId());
    Session l = id == null ? new Session() : get(sessions, u, id);
    require(
      !i.date().isAfter(today(u)) && !i.date().isBefore(b.startDate),
      "Choose a date between the start date and today"
    );
    int used = history(u, b.id)
      .stream()
      .filter(x -> !x.id.equals(id))
      .mapToInt(x -> x.pages)
      .sum();
    require(
      used + i.pages() <= b.pages,
      "Only " + (b.pages - used) + " pages remaining"
    );
    require(
      !tooHigh(i.firstPage(), b.pages - i.pages() + 1) &&
        (i.lastPage() == null || i.lastPage() >= i.pages()) &&
        !tooHigh(i.lastPage(), b.pages) &&
        (i.lastPage() == null ||
          i.firstPage() == null ||
          i.lastPage() - i.firstPage() + 1 == i.pages()),
      "Page range must match pages read"
    );
    l.bookId = b.id;
    l.date = i.date();
    l.pages = i.pages();
    l.firstPage = i.firstPage();
    l.lastPage = i.lastPage();
    l.minutes = i.minutes();
    l.summary = i.summary();
    l.notes = i.notes();
    l.quote = i.quote();
    return save(sessions, u, l);
  }

  // Replay distinct local dates. Today's absence is provisional until midnight.
  static Streak score(SortedSet<LocalDate> dates, LocalDate today, Streak s) {
    int current = 0,
      high = 0,
      chain = 0,
      missed = 0;
    LocalDate last = null;
    for (var d : dates) {
      if (d.isAfter(today)) break;
      int gap = last == null ? 0 : (int) ChronoUnit.DAYS.between(last, d) - 1;
      missed += gap;
      current = Math.max(0, current - gap) + 1;
      chain = gap > 0 ? 1 : chain + 1;
      high = Math.max(high, current);
      last = d;
    }
    int gap =
      last == null
        ? 0
        : Math.max(0, (int) ChronoUnit.DAYS.between(last, today) - 1);
    s.currentCount = Math.max(0, current - gap);
    s.missed = missed + gap;
    s.highest = high;
    s.consecutive = gap > 0 ? 0 : chain;
    s.processed = dates.contains(today) ? today : today.minusDays(1);
    return s;
  }

  void notify(Long u, Set<String> existing, String key, String text, Prefs p) {
    if (!p.enabled || !existing.add(key)) return;
    var n = new Notice();
    n.userId = u;
    n.eventKey = key;
    n.message = text;
    n.mailed = !p.emailAlerts;
    notices.save(n);
  }

  void scheduled(Long u) {
    accounts.lock(u).orElseThrow();
    reconcile(u);
  }

  void reconcile(Long u) {
    var p = settings(u);
    var now = ZonedDateTime.now(ZoneId.of(p.zone));
    var today = now.toLocalDate();
    var logs = all(sessions, u);
    var days = new TreeMap<LocalDate, Activity>();
    var totals = new HashMap<Long, Integer>();
    for (var l : logs) {
      var a = days.computeIfAbsent(l.date, d -> {
        var x = new Activity();
        x.userId = u;
        x.date = d;
        x.pages = 0;
        x.minutes = 0;
        return x;
      });
      a.pages += l.pages;
      a.minutes += l.minutes == null ? 0 : l.minutes;
      totals.merge(l.bookId, l.pages, Integer::sum);
    }
    var pending = new TreeMap<>(days);
    for (var a : all(activity, u)) {
      var x = pending.remove(a.date);
      if (x == null) activity.delete(a);
      else {
        a.pages = x.pages;
        a.minutes = x.minutes;
      }
    }
    activity.saveAll(pending.values());
    var streak = score(
      days.navigableKeySet(),
      today,
      all(streaks, u).stream().findFirst().orElseGet(Streak::new)
    );
    streak.userId = u;
    streaks.save(streak);
    var keys = all(notices, u)
      .stream()
      .map(n -> n.eventKey)
      .collect(Collectors.toSet());
    int done = 0,
      target = 0;
    var shelf = all(books, u);
    var reminder = today
      .atTime(LocalTime.parse(p.reminderTime))
      .atZone(now.getZone());
    boolean due = !now.isBefore(reminder);
    // Wake up on the next local boundary, including after downtime or a DST change.
    p.nextCheck = (
      !due && p.enabled
        ? reminder
        : today.plusDays(1).atStartOfDay(now.getZone())
    ).toInstant();
    for (var b : shelf) {
      int read = totals.getOrDefault(b.id, 0);
      int todayPages = logs
        .stream()
        .filter(l -> l.bookId.equals(b.id) && l.date.equals(today))
        .mapToInt(l -> l.pages)
        .sum();
      long left = ChronoUnit.DAYS.between(today, b.startDate.plusDays(b.days));
      if (read == b.pages) {
        done++;
        notify(
          u,
          keys,
          "finish-" + b.id,
          "Finished " + b.title + "! Add your review.",
          p
        );
      }
      if (
        !b.paused && !b.startDate.isAfter(today) && read - todayPages < b.pages
      ) {
        target += Math.ceil(
          (b.pages - read + todayPages) / (double) Math.max(1, left)
        );
        if (due && left <= 3 && left > 0 && read < b.pages) notify(
          u,
          keys,
          "deadline-" + b.id + "-" + today,
          b.title + " is due " + b.startDate.plusDays(b.days - 1),
          p
        );
      }
    }
    if (due) {
      if (target > 0) notify(
        u,
        keys,
        "daily-" + today,
        "Time to read. Today's target is " +
          target +
          " pages. You've read " +
          (days.containsKey(today) ? days.get(today).pages : 0) +
          ".",
        p
      );
      if (
        !days.isEmpty() &&
        days.firstKey().isBefore(today.minusDays(1)) &&
        !days.containsKey(today.minusDays(1))
      ) notify(
        u,
        keys,
        "miss-" + today,
        "You missed yesterday. Read a page today to build your streak.",
        p
      );
    }
    long pages = totals.values().stream().mapToLong(Integer::longValue).sum();
    int h = streak.highest;
    boolean[] unlocked = {
      !shelf.isEmpty(),
      !logs.isEmpty(),
      h >= 5,
      h >= 7,
      h >= 15,
      h >= 30,
      pages >= 100,
      pages >= 500,
      pages >= 1000,
      done > 0,
      done >= 5,
      all(notes, u).size() >= 5,
      all(actions, u)
        .stream()
        .anyMatch(a -> "Applied".equals(a.status)),
    };
    var earned = all(awards, u)
      .stream()
      .map(a -> a.badgeId)
      .toList();
    for (int i = 0; i < unlocked.length; i++) if (
      unlocked[i] && !earned.contains(i + 1L)
    ) {
      var a = new Award();
      a.userId = u;
      a.badgeId = i + 1L;
      awards.save(a);
    }
  }
}
