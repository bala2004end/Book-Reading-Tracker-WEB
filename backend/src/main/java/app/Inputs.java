package app;

import jakarta.validation.constraints.*;
import java.time.*;

record BookInput(
  @NotBlank @Size(max = 200) String title,
  @NotBlank @Size(max = 180) String author,
  @Min(1) @Max(1000000) int pages,
  @NotNull LocalDate startDate,
  @Min(5) @Max(36500) int days,
  @Size(max = 100) String category,
  @Size(max = 1500000) String cover,
  LocalDate purchased,
  @Size(max = 5000) String reason,
  @Size(max = 5000) String goal,
  boolean paused
) {}

record SessionInput(
  @NotNull Long bookId,
  @NotNull LocalDate date,
  @Min(1) @Max(1000000) int pages,
  @Positive Integer firstPage,
  @Positive Integer lastPage,
  @Positive @Max(1440) Integer minutes,
  @Size(max = 5000) String summary,
  @Size(max = 5000) String notes,
  @Size(max = 5000) String quote
) {}

record NoteInput(
  @NotBlank @Size(max = 220) String title,
  @NotBlank
  @Pattern(
    regexp = "Chapter|Page|Daily summary|Lesson|Quote|Reflection|Implementation|Vocabulary"
  )
  String kind,
  @NotBlank @Size(max = 100000) String body,
  boolean pinned,
  boolean bookmarked
) {}

record ActionInput(
  @NotNull Long bookId,
  @NotBlank @Size(max = 5000) String lesson,
  @Size(max = 5000) String importance,
  @Size(max = 5000) String application,
  @Size(max = 5000) String step,
  LocalDate targetDate,
  @NotNull @Pattern(regexp = "Pending|In Progress|Applied") String status,
  @Size(max = 5000) String reflection
) {}

record ReviewInput(
  @Min(1) @Max(5) int rating,
  @Size(max = 5000) String review,
  @Size(max = 5000) String lesson,
  boolean recommend,
  @Size(max = 5000) String influence
) {}

record SettingsInput(
  @NotBlank @Size(max = 100) String name,
  @NotBlank @Size(max = 100) String zone,
  @NotBlank @Pattern(regexp = "[0-9]{2}:[0-9]{2}") String reminderTime,
  boolean enabled,
  boolean emailAlerts
) {}
