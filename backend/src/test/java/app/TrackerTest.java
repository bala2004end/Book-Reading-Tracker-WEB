package app;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;

class TrackerTest {

  @Test
  void penalties() {
    var d = LocalDate.of(2026, 1, 5);
    var dates = new TreeSet<>(
      List.of(d, d, d.plusDays(1), d.plusDays(2), d.plusDays(5))
    );
    var s = Library.score(dates, d.plusDays(5), new Streak());
    assertEquals(2, s.currentCount);
    assertEquals(3, s.highest);
    assertEquals(2, s.missed);
    assertEquals(1, s.consecutive);
    assertEquals(2, Library.score(dates, d.plusDays(5), s).currentCount);
    assertEquals(0, Library.score(dates, d.plusDays(20), s).currentCount);
    assertEquals(0, Library.score(new TreeSet<>(), d, s).missed);
  }

  @Test
  void zones() {
    var lib = new Library();
    lib.prefs = mock(PrefsRepo.class);
    var p = new Prefs();
    when(lib.prefs.findByUserIdOrderByIdDesc(1L)).thenReturn(List.of(p));
    for (String z : List.of(
      "Asia/Kolkata",
      "Pacific/Kiritimati",
      "America/Los_Angeles"
    )) {
      p.zone = z;
      assertEquals(LocalDate.now(ZoneId.of(z)), lib.today(1L));
    }
  }
}
