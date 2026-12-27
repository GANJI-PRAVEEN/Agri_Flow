package com.agriflow;

import com.agriflow.entity.Account;
import com.agriflow.repository.Accounts;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.security.crypto.password.PasswordEncoder;

@SpringBootApplication
public class Application {

  public static void main(String[] args) {
    java.util.TimeZone.setDefault(
      java.util.TimeZone.getTimeZone("Asia/Kolkata")
    );
    SpringApplication.run(Application.class, args);
  }

  @Bean
  ApplicationRunner seed(
    JdbcTemplate db,
    Accounts accounts,
    PasswordEncoder encoder,
    @Value("${app.demo}") boolean demo,
    @Value("${ADMIN_EMAIL:}") String email,
    @Value("${ADMIN_PASSWORD:}") String password
  ) {
    return args -> {
      if (
        demo &&
        db.queryForObject(
          "select count(*) from price_sources where demo",
          Integer.class
        ) == 0
      ) new ResourceDatabasePopulator(
        new ClassPathResource("demo.sql")
      ).execute(db.getDataSource());
      if (
        !email.isBlank() &&
        password.length() >= 12 &&
        accounts.findByEmail(email.toLowerCase()).isEmpty()
      ) accounts.save(
        new Account(email.toLowerCase(), encoder.encode(password), "ADMIN")
      );
    };
  }
}
