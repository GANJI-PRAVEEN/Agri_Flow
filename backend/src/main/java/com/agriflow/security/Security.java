package com.agriflow.security;

import static org.springframework.http.HttpMethod.GET;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.*;

@Configuration
public class Security {

  @Bean
  BCryptPasswordEncoder passwords() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  SecretKeySpec key(@Value("${app.secret}") String secret) {
    var bytes = secret.getBytes(StandardCharsets.UTF_8);
    if (bytes.length < 32) throw new IllegalArgumentException(
      "JWT_SECRET requires 32+ bytes"
    );
    return new SecretKeySpec(bytes, "HmacSHA256");
  }

  @Bean
  JwtDecoder decoder(SecretKeySpec key) {
    return NimbusJwtDecoder.withSecretKey(key).build();
  }

  @Bean
  JwtEncoder encoder(SecretKeySpec key) {
    return new NimbusJwtEncoder(new ImmutableSecret<>(key));
  }

  @Bean
  SecurityFilterChain chain(
    HttpSecurity http,
    @Value("${app.origin}") String origin
  ) throws Exception {
    var cors = new CorsConfiguration();
    cors.setAllowedOrigins(List.of(origin.split(",")));
    cors.setAllowedHeaders(List.of("Authorization", "Content-Type"));
    cors.setAllowedMethods(List.of("GET", "POST", "PUT", "OPTIONS"));
    return http
      .csrf(c -> c.disable())
      .cors(c -> c.configurationSource(r -> cors))
      .sessionManagement(c ->
        c.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
      )
      .authorizeHttpRequests(c ->
        c
          .requestMatchers(
            "/api/auth/**",
            "/swagger-ui/**",
            "/swagger-ui.html",
            "/v3/api-docs/**",
            "/error"
          )
          .permitAll()
          .requestMatchers(
            GET,
            "/health",
            "/api/prices/**",
            "/api/commodities/**",
            "/api/markets",
            "/api/markets/{id:[0-9]+}"
          )
          .permitAll()
          .requestMatchers("/api/admin/**")
          .hasAuthority("SCOPE_ADMIN")
          .anyRequest()
          .authenticated()
      )
      .oauth2ResourceServer(c -> c.jwt(j -> {}))
      .build();
  }
}
