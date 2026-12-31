package app;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@Transactional
class Auth {

  @Autowired
  AccountRepo accounts;

  @Autowired
  PrefsRepo prefs;

  @Autowired
  JwtEncoder encoder;

  @Autowired
  BCryptPasswordEncoder bcrypt;

  @Autowired
  Library library;

  record Credentials(
    @Size(max = 100) String name,
    @Email @NotBlank @Size(max = 240) String email,
    @NotBlank @Size(min = 8, max = 72) String password
  ) {}

  @PostMapping("/register")
  Map<String, String> register(@Valid @RequestBody Credentials input) {
    if (input.name() == null || input.name().isBlank())
      throw new IllegalArgumentException("Enter your name");
    String password = input.password();
    if (password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72)
      throw new IllegalArgumentException("Password exceeds 72 UTF-8 bytes");
    if (
      password.codePointCount(0, password.length()) < 8 ||
      !password.matches("(?s).*\\p{Lu}.*") ||
      !password.matches("(?s).*\\p{Ll}.*") ||
      !password.matches("(?s).*\\p{Nd}.*") ||
      !password.matches("(?s).*[\\p{P}\\p{S}].*")
    ) throw new IllegalArgumentException(
      "Use at least 8 characters with uppercase and lowercase letters, a number and a symbol"
    );
    var a = new Account();
    a.name = input.name().trim();
    a.email = input.email().toLowerCase(Locale.ROOT);
    a.version = 0;
    a.password = bcrypt.encode(input.password());
    accounts.save(a);
    var p = new Prefs();
    p.zone = "Asia/Kolkata";
    p.userId = a.id;
    p.reminderTime = "19:00";
    p.enabled = true;
    prefs.save(p);
    return token(a);
  }

  @PostMapping("/login")
  Map<String, String> login(@Valid @RequestBody Credentials input) {
    var a = accounts
      .findByEmail(input.email().toLowerCase(Locale.ROOT))
      .orElseThrow(Denied::new);
    if (
      input
        .password()
        .getBytes(java.nio.charset.StandardCharsets.UTF_8)
        .length > 72 ||
      !bcrypt.matches(input.password(), a.password)
    ) throw new Denied();
    accounts.lock(a.id);
    library.reconcile(a.id);
    return token(a);
  }

  Map<String, String> token(Account a) {
    var now = Instant.now();
    var claims = JwtClaimsSet.builder()
      .issuer("readquest")
      .subject(a.id.toString())
      .issuedAt(now)
      .expiresAt(now.plusSeconds(28800))
      .claim("version", a.version)
      .build();
    return Map.of(
      "token",
      encoder
        .encode(
          JwtEncoderParameters.from(
            JwsHeader.with(MacAlgorithm.HS256).build(),
            claims
          )
        )
        .getTokenValue()
    );
  }
}

class Denied extends RuntimeException {}

class Missing extends RuntimeException {}

@RestControllerAdvice
class Errors {

  @ExceptionHandler(Denied.class)
  ResponseEntity<?> denied() {
    return error(401, "Invalid credentials or expired session");
  }

  @ExceptionHandler(Missing.class)
  ResponseEntity<?> missing() {
    return error(404, "Record not found");
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<?> duplicate() {
    return error(409, "Duplicate email or conflicting record");
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  ResponseEntity<?> invalid(MethodArgumentNotValidException e) {
    var f = e.getBindingResult().getFieldError();
    return error(400, f.getField() + " " + f.getDefaultMessage());
  }

  @ExceptionHandler({
    IllegalArgumentException.class,
    DateTimeException.class,
    org.springframework.http.converter.HttpMessageNotReadableException.class,
  })
  ResponseEntity<?> bad(Exception e) {
    return error(
      400,
      e instanceof IllegalArgumentException
        ? e.getMessage()
        : "Check dates and whole numbers"
    );
  }

  ResponseEntity<?> error(int status, String message) {
    return ResponseEntity.status(status).body(Map.of("message", message));
  }
}
