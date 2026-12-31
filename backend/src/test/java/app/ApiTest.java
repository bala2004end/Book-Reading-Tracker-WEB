package app;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.*;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest(
  properties = {
    "REMINDER_CRON=-",
    "spring.datasource.url=${TEST_DB_URL}",
    "JWT_SECRET=temporary-test-signature-only-000000000000",
  }
)
@AutoConfigureMockMvc
class ApiTest {

  @Autowired
  MockMvc mvc;

  @Autowired
  ObjectMapper om;

  String token;

  JsonNode call(
    MockHttpServletRequestBuilder req,
    Object body,
    int expected
  ) throws Exception {
    if (token != null) req.header("Authorization", "Bearer " + token);
    if (body != null) req
      .contentType("application/json")
      .content(om.writeValueAsBytes(body));
    var response = mvc
      .perform(req)
      .andExpect(status().is(expected))
      .andReturn()
      .getResponse();
    return om.readTree(response.getContentAsByteArray());
  }

  void register() throws Exception {
    token = null;
    var input = Map.of(
      "email",
      UUID.randomUUID() + "@example.com",
      "password",
      "test-Pass123",
      "name",
      "Reader"
    );
    token = call(post("/api/auth/register"), input, 200).get("token").asText();
    token = call(post("/api/auth/login"), input, 200).get("token").asText();
  }

  @Test
  void rejectIncompleteRegistrationPasswords() throws Exception {
    for (String password : List.of(
      "Aa1!", "lowercase1!", "UPPERCASE1!", "LettersOnly!", "Letters123",
      "Letters123 ", "Aa1!" + "é".repeat(35)
    )) {
      call(post("/api/auth/register"), Map.of(
        "name", "Reader", "email", UUID.randomUUID() + "@example.org",
        "password", password
      ), 400);
    }
  }

  @Test
  void workflow() throws Exception {
    call(get("/api/dashboard"), null, 401);
    register();
    var today = LocalDate.now(ZoneId.of("Asia/Kolkata"));
    var b = new HashMap<String, Object>(
      Map.of(
        "title",
        "Book",
        "author",
        "Author",
        "pages",
        10,
        "days",
        4,
        "startDate",
        today.minusDays(5)
      )
    );
    call(post("/api/books"), b, 400);
    b.put("days", 5.5);
    call(post("/api/books"), b, 400);
    b.put("days", 5);
    long id = call(post("/api/books"), b, 200).get("id").asLong();
    String path = "/api/reading-logs";
    var l = new HashMap<String, Object>(
      Map.of("bookId", id, "date", today.plusDays(1), "pages", 5)
    );
    call(post(path), l, 400);
    l.put("date", today);
    call(post(path), l, 200);
    var session = call(post(path), l, 200).get("id").asLong();
    call(post(path), l, 400);
    var data = call(get("/api/dashboard"), null, 200);
    org.junit.jupiter.api.Assertions.assertEquals(
      1,
      data.at("/streak/currentCount").asInt()
    );
    org.junit.jupiter.api.Assertions.assertEquals(
      10,
      data.at("/activity/0/pages").asInt()
    );
    call(put("/api/books/" + id + "/review"), Map.of("rating", 5), 200);
    l.put("pages", 3);
    l.put("date", today.minusDays(1));
    call(put(path + "/" + session), l, 200);
    org.junit.jupiter.api.Assertions.assertEquals(
      2,
      call(get("/api/streaks"), null, 200).get("currentCount").asInt()
    );
    call(put("/api/books/" + id + "/review"), Map.of("rating", 4), 400);
    call(delete(path + "/" + session), null, 200);
    org.junit.jupiter.api.Assertions.assertEquals(
      1,
      call(get("/api/streaks"), null, 200).get("currentCount").asInt()
    );
    long note = call(
      post("/api/books/" + id + "/notes"),
      Map.of("kind", "Chapter", "title", "One", "body", "A lesson"),
      200
    )
      .get("id")
      .asLong();
    call(
      post("/api/learning-actions"),
      Map.of("bookId", id, "lesson", "Walk", "status", "Applied"),
      200
    );
    call(
      put("/api/settings"),
      Map.of(
        "name",
        "New Name",
        "zone",
        "Asia/Kolkata",
        "enabled",
        true,
        "reminderTime",
        "00:00"
      ),
      200
    );
    var before = call(get("/api/dashboard"), null, 200);
    var after = call(get("/api/dashboard"), null, 200);
    org.junit.jupiter.api.Assertions.assertEquals(
      before.get("awards"),
      after.get("awards")
    );
    org.junit.jupiter.api.Assertions.assertEquals(
      before.get("notifications"),
      after.get("notifications")
    );
    register();
    call(delete("/api/notes/" + note), null, 404);
    call(get("/api/books/" + id), null, 404);
    call(post(path), l, 404);
    call(post("/api/auth/logout"), null, 200);
    call(get("/api/dashboard"), null, 401);
  }
}
