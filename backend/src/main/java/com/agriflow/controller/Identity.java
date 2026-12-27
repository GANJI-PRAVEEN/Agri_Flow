package com.agriflow.controller;

import static org.springframework.http.HttpStatus.*;

import com.agriflow.entity.Account;
import com.agriflow.repository.Accounts;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class Identity {

  final Accounts accounts;
  final JdbcTemplate db;
  final PasswordEncoder passwords;
  final JwtEncoder jwt;

  public Identity(
    Accounts accounts,
    JdbcTemplate db,
    PasswordEncoder passwords,
    JwtEncoder jwt
  ) {
    this.accounts = accounts;
    this.db = db;
    this.passwords = passwords;
    this.jwt = jwt;
  }

  public record Profile(
    @NotBlank @Size(max = 100) String name,
    @NotNull @Pattern(regexp = "[0-9]{10}") String phone,
    @NotBlank @Size(max = 100) String village,
    @NotBlank @Size(max = 100) String district,
    @NotBlank @Size(max = 100) String state,
    @NotNull @Pattern(regexp = "[1-9][0-9]{5}") String pincode
  ) {}

  record Credentials(
    @Email @NotBlank @Size(max = 254) String email,
    @NotBlank @Size(min = 8, max = 72) String password,
    @Valid Profile profile
  ) {}

  @Transactional
  @ResponseStatus(CREATED)
  @PostMapping("/auth/register")
  public Object register(@Valid @RequestBody Credentials c) {
    if (
      c.profile == null ||
      c.password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72
    ) throw new IllegalArgumentException();
    Account a = accounts.save(
      new Account(
        c.email.toLowerCase(Locale.ROOT),
        passwords.encode(c.password),
        "FARMER"
      )
    );
    save(a.id, c.profile);
    return token(a);
  }

  @PostMapping("/auth/login")
  Object login(@Valid @RequestBody Credentials c) {
    return token(
      accounts
        .findByEmail(c.email.toLowerCase(Locale.ROOT))
        .filter(a -> passwords.matches(c.password, a.password))
        .orElseThrow(() ->
          new ResponseStatusException(
            UNAUTHORIZED,
            "Incorrect email or password"
          )
        )
    );
  }

  Object token(Account a) {
    var now = Instant.now();
    var claims = JwtClaimsSet.builder()
      .subject(a.id.toString())
      .issuedAt(now)
      .expiresAt(now.plusSeconds(14400))
      .claim("scope", a.role)
      .build();
    return Map.of(
      "token",
      jwt
        .encode(
          JwtEncoderParameters.from(
            JwsHeader.with(MacAlgorithm.HS256).build(),
            claims
          )
        )
        .getTokenValue(),
      "role",
      a.role,
      "email",
      a.email
    );
  }

  @GetMapping("/farmer/profile")
  Object profile(Principal p) {
    return db.queryForMap(
      "select email,name,phone,village,district,state,pincode from users left join farmer_profiles on user_id=id where id=?",
      Long.valueOf(p.getName())
    );
  }

  @PutMapping("/farmer/profile")
  Object change(Principal p, @Valid @RequestBody Profile profile) {
    save(Long.valueOf(p.getName()), profile);
    return profile(p);
  }

  void save(long id, Profile f) {
    db.update(
      """
      insert into farmer_profiles(user_id,name,phone,village,district,state,pincode) values (?,?,?,?,?,?,?)
      on conflict(user_id) do update set name=excluded.name,phone=excluded.phone,village=excluded.village,
      district=excluded.district,state=excluded.state,pincode=excluded.pincode,updated_at=now()
      """,
      id,
      f.name,
      f.phone,
      f.village,
      f.district,
      f.state,
      f.pincode
    );
  }
}
