package app;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.security.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.*;
import org.springframework.context.annotation.*;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.*;

@SpringBootApplication
@EnableScheduling
@SecurityScheme(name = "jwt", type = SecuritySchemeType.HTTP, scheme = "bearer")
@OpenAPIDefinition(security = @SecurityRequirement(name = "jwt"))
public class ReadQuest {

  public static void main(String[] args) {
    SpringApplication.run(ReadQuest.class, args);
  }

  @Bean
  BCryptPasswordEncoder passwords() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  SecretKeySpec secret(@Value("${JWT_SECRET}") String secret) {
    if (secret.length() < 32) throw new IllegalArgumentException(
      "JWT_SECRET requires at least 32 characters"
    );
    return new SecretKeySpec(
      secret.getBytes(StandardCharsets.UTF_8),
      "HmacSHA256"
    );
  }

  @Bean
  JwtEncoder encoder(SecretKeySpec key) {
    return new NimbusJwtEncoder(new ImmutableSecret<>(key));
  }

  @Bean
  JwtDecoder decoder(SecretKeySpec key) {
    var d = NimbusJwtDecoder.withSecretKey(key).build();
    d.setJwtValidator(JwtValidators.createDefaultWithIssuer("readquest"));
    return d;
  }

  @Bean
  SecurityFilterChain security(
    HttpSecurity http,
    @Value("${WEB_ORIGIN:http://localhost:5173}") String origin
  ) throws Exception {
    var cors = new CorsConfiguration();
    cors.setAllowedOrigins(List.of(origin.split(",")));
    cors.setAllowedHeaders(List.of("Authorization", "Content-Type"));
    cors.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
    return http
      .csrf(c -> c.disable())
      .cors(c -> c.configurationSource(r -> cors))
      .sessionManagement(s ->
        s.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
      )
      .authorizeHttpRequests(a ->
        a
          .requestMatchers(
            "/api/auth/register",
            "/api/auth/login",
            "/swagger-ui/**",
            "/swagger-ui.html",
            "/v3/api-docs/**",
            "/error"
          )
          .permitAll()
          .anyRequest()
          .authenticated()
      )
      .oauth2ResourceServer(s -> s.jwt(j -> {}))
      .build();
  }
}
