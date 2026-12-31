package app;

import org.springframework.beans.factory.annotation.*;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
class Reminders {

  @Autowired
  Library lib;

  @Autowired
  org.springframework.transaction.support.TransactionTemplate tx;

  @Autowired(required = false)
  JavaMailSender mail;

  @Value("${SMTP_HOST:}")
  String host;

  @Value("${SMTP_FROM:}")
  String from;

  private final org.slf4j.Logger logger = org.slf4j.LoggerFactory.getLogger(
    Reminders.class
  );

  @Scheduled(cron = "${REMINDER_CRON:0 * * * * *}")
  void tick() {
    for (Long u : lib.prefs.due(java.time.Instant.now()))
      try {
        tx.executeWithoutResult(s -> lib.scheduled(u));
      } catch (Exception e) {
        logger.error("Reconciliation failed for {}", u, e);
      }
    if (host.isBlank() || mail == null) return;
    for (var n : lib.notices.findByMailedFalse())
      try {
        var p = lib.settings(n.userId);
        if (p.enabled && p.emailAlerts) {
          var m = new SimpleMailMessage();
          m.setFrom(from);
          m.setTo(lib.accounts.findById(n.userId).orElseThrow().email);
          m.setSubject("ReadQuest reminder");
          m.setText(n.message);
          mail.send(m);
        }
        n.mailed = true;
        lib.notices.save(n);
      } catch (Exception e) {
        logger.warn("Email deferred for notice {}", n.id);
      }
  }
}
