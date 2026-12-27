package com.agriflow.controller;

import static com.agriflow.controller.Catalog.*;

import com.agriflow.service.*;
import com.fasterxml.jackson.databind.*;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class Analyses {

  final Ranking ranking;
  final Routes routes;
  final JdbcTemplate db;
  final ObjectMapper json;

  public Analyses(
    Ranking ranking,
    Routes routes,
    JdbcTemplate db,
    ObjectMapper json
  ) {
    this.ranking = ranking;
    this.routes = routes;
    this.db = db;
    this.json = json;
  }

  @GetMapping("/markets/nearby")
  Object nearby(
    @RequestParam String location,
    @RequestParam(defaultValue = "100") int roundKm
  ) {
    if (
      location.isBlank() || location.length() > 150 || roundKm <= 0
    ) throw new IllegalArgumentException();
    var origin = routes.origin(location);
    var list = new ArrayList<Map<String, Object>>();
    for (var m : db.queryForList(
      "select *,id market_id from markets where active"
    ))
      routes
        .distance(origin, m)
        .filter(k -> k.doubleValue() <= roundKm)
        .ifPresent(k -> {
          m.put("km", k);
          list.add(m);
        });
    list.sort(Comparator.comparing(m -> (java.math.BigDecimal) m.get("km")));
    return Map.of("origin", origin, "items", list);
  }

  @PostMapping("/recommendations/analyze")
  Object analyze(
    @Valid @RequestBody Ranking.Input input,
    Principal p
  ) throws Exception {
    var result = ranking.analyze(input);
    Long id = result.results().isEmpty()
      ? 0L
      : db.queryForObject(
          "insert into farmer_analyses(user_id,snapshot) values (?,?::jsonb) returning id",
          Long.class,
          Long.valueOf(p.getName()),
          json.writeValueAsString(result)
        );
    return Map.of("id", id, "snapshot", result);
  }

  @GetMapping("/recommendations/history")
  Object history(
    Principal p,
    @RequestParam(defaultValue = "0") int page,
    @RequestParam(defaultValue = "20") int size
  ) {
    return db
      .queryForList(
        "select id,created_at,snapshot::text snapshot from farmer_analyses where user_id=? order by id desc limit ? offset ?",
        Long.valueOf(p.getName()),
        limit(size),
        offset(page, size)
      )
      .stream()
      .map(this::parse)
      .toList();
  }

  Map<String, Object> parse(Map<String, Object> row) {
    try {
      row.put("snapshot", json.readTree(row.get("snapshot").toString()));
      return row;
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  @GetMapping("/recommendations/{id}")
  Object get(@PathVariable long id, Principal p) {
    return parse(
      db.queryForMap(
        "select id,created_at,snapshot::text snapshot from farmer_analyses where user_id=? and id=?",
        Long.valueOf(p.getName()),
        id
      )
    );
  }
}
