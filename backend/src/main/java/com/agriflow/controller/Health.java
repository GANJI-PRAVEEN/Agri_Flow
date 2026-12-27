package com.agriflow.controller;

import java.util.Map;
import org.springframework.boot.availability.ApplicationAvailability;
import org.springframework.boot.availability.ReadinessState;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class Health {
  private final JdbcTemplate db;
  private final ApplicationAvailability availability;

  public Health(JdbcTemplate db, ApplicationAvailability availability) {
    this.db = db;
    this.availability = availability;
  }

  @GetMapping("/health")
  public ResponseEntity<Map<String, String>> health() {
    if (availability.getReadinessState() == ReadinessState.ACCEPTING_TRAFFIC) {
      try {
        db.queryForObject("select 1", Integer.class);
        return ResponseEntity.ok(Map.of("status", "UP"));
      } catch (DataAccessException unavailable) {
        // Never disclose connection details on the public readiness endpoint.
      }
    }
    return ResponseEntity.status(503).body(Map.of("status", "DOWN"));
  }
}
