package app;

import com.fasterxml.jackson.annotation.*;
import jakarta.persistence.*;
import java.time.*;
import java.util.*;
import org.springframework.data.jpa.repository.*;

@MappedSuperclass
abstract class Row {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Column(updatable = false)
  public Instant createdAt = Instant.now();
}

@MappedSuperclass
abstract class Owned extends Row {

  @JsonIgnore
  public Long userId;
}

@org.springframework.data.repository.NoRepositoryBean
interface Shelf<T extends Owned> extends JpaRepository<T, Long> {
  List<T> findByUserIdOrderByIdDesc(Long user);
  Optional<T> findByIdAndUserId(Long id, Long user);
}

@Entity
@Table(name = "users")
class Account extends Row {

  public String name;
  public String email;

  @JsonIgnore
  public String password;

  @JsonIgnore
  public Integer version;
}

interface AccountRepo extends JpaRepository<Account, Long> {
  Optional<Account> findByEmail(String email);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @org.springframework.data.jpa.repository.Query(
    "select a from Account a where a.id=?1"
  )
  Optional<Account> lock(Long id);
}

@Entity
@Table(name = "books")
class Book extends Owned {

  public String title;
  public String author;
  public Integer pages;
  public LocalDate startDate;
  public Integer days;
  public String category;

  @Column(columnDefinition = "longtext")
  public String cover;

  public LocalDate purchased;

  @Column(columnDefinition = "text")
  public String reason;

  @Column(columnDefinition = "text")
  public String goal;

  public boolean paused;
}

interface BookRepo extends Shelf<Book> {}

@Entity
@Table(name = "reading_logs")
class Session extends Owned {

  public Long bookId;
  public LocalDate date;
  public Integer pages;
  public Integer firstPage;
  public Integer lastPage;
  public Integer minutes;

  @Column(columnDefinition = "text")
  public String summary;

  @Column(columnDefinition = "text")
  public String notes;

  @Column(columnDefinition = "text")
  public String quote;
}

interface SessionRepo extends Shelf<Session> {}

@Entity
@Table(name = "book_notes")
class Note extends Owned {

  public Long bookId;
  public String title;
  public String kind;

  @Column(columnDefinition = "longtext")
  public String body;

  public boolean pinned;
  public boolean bookmarked;
}

interface NoteRepo extends Shelf<Note> {}

@Entity
@Table(name = "learning_actions")
class Action extends Owned {

  public Long bookId;

  @Column(columnDefinition = "text")
  public String lesson;

  @Column(columnDefinition = "text")
  public String importance;

  @Column(columnDefinition = "text")
  public String application;

  @Column(columnDefinition = "text")
  public String step;

  public LocalDate targetDate;
  public String status;

  @Column(columnDefinition = "text")
  public String reflection;
}

interface ActionRepo extends Shelf<Action> {}

@Entity
@Table(name = "book_reviews")
class Review extends Owned {

  public Long bookId;
  public Integer rating;

  @Column(columnDefinition = "text")
  public String review;

  @Column(columnDefinition = "text")
  public String lesson;

  public boolean recommend;

  @Column(columnDefinition = "text")
  public String influence;
}

interface ReviewRepo extends Shelf<Review> {}

@Entity
@Table(name = "user_settings")
class Prefs extends Owned {

  @JsonIgnore
  public Instant nextCheck;

  public String zone;
  public String reminderTime;
  public boolean enabled;
  public boolean emailAlerts;
}

interface PrefsRepo extends Shelf<Prefs> {
  @org.springframework.data.jpa.repository.Query(
    "select p.userId from Prefs p where p.nextCheck is null or p.nextCheck <= ?1"
  )
  List<Long> due(Instant now);
}

@Entity
@Table(name = "reading_streaks")
class Streak extends Owned {

  public Integer currentCount;
  public Integer highest;
  public Integer consecutive;
  public Integer missed;
  public LocalDate processed;
}

interface StreakRepo extends Shelf<Streak> {}

@Entity
@Table(name = "daily_reading_activity")
class Activity extends Owned {

  public LocalDate date;
  public Integer pages;
  public Integer minutes;
}

interface ActivityRepo extends Shelf<Activity> {}

@Entity
@Table(name = "notifications")
class Notice extends Owned {

  public String eventKey;

  @Column(columnDefinition = "text")
  public String message;

  public boolean seen;
  public boolean mailed;
}

interface NoticeRepo extends Shelf<Notice> {
  List<Notice> findByMailedFalse();
}

@Entity
@Table(name = "achievements")
class Badge extends Row {

  public String name;
}

interface BadgeRepo extends JpaRepository<Badge, Long> {}

@Entity
@Table(name = "user_achievements")
class Award extends Owned {

  public Long badgeId;
}

interface AwardRepo extends Shelf<Award> {}
