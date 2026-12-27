package com.agriflow.controller;

import static com.agriflow.controller.Catalog.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
public class Admin {

  final JdbcTemplate db;
  final TransactionTemplate tx;

  public Admin(JdbcTemplate db, TransactionTemplate tx) {
    this.db = db;
    this.tx = tx;
  }

  @GetMapping("/dashboard")
  Object stats() {
    return Map.of(
      "stats",
      db.queryForMap(
        """
        select (select count(*) from users) users,(select count(*) from farmer_analyses) analyses,
        (select count(*) from market_prices) prices,(select count(*) from markets) markets
        """
      ),
      "markets",
      db.queryForList("select * from markets order by name"),
      "commodities",
      db.queryForList("select * from commodities order by name"),
      "activity",
      db.queryForList(
        "select 'Analysis saved' event,created_at from farmer_analyses union all select 'Registration',created_at from users union all select 'Import '||status,created_at from ingestion_logs order by created_at desc limit 15"
      )
    );
  }

  @GetMapping("/ingestion-logs")
  Object logs(
    @RequestParam(defaultValue = "0") int page,
    @RequestParam(defaultValue = "30") int size
  ) {
    return db.queryForList(
      "select * from ingestion_logs order by id desc limit ? offset ?",
      limit(size),
      offset(page, size)
    );
  }

  record Entry(
    Long id,
    @NotBlank @Size(max = 150) String name,
    String district,
    String state,
    Double lat,
    Double lon,
    @PositiveOrZero BigDecimal minimum,
    boolean active
  ) {}

  @PostMapping("/commodities")
  Object crop(@RequestBody @Valid Entry e) {
    if (e.id == null) return db.queryForMap(
      "insert into commodities(name,active) values(?,?) returning *",
      e.name.trim(),
      e.active
    );
    return db.queryForMap(
      "update commodities set name=?,active=?,updated_at=now() where id=? returning *",
      e.name.trim(),
      e.active,
      e.id
    );
  }

  @PostMapping("/markets")
  Object market(@RequestBody @Valid Entry e) {
    if (
      e.district == null ||
      e.state == null ||
      e.district.isBlank() ||
      e.state.isBlank() ||
      e.minimum == null
    ) throw new IllegalArgumentException();
    if (e.id == null) return db.queryForMap(
      "insert into markets(name,district,state,lat,lon,minimum,active) values(?,?,?,?,?,?,?) returning *",
      e.name.trim(),
      e.district.trim(),
      e.state.trim(),
      e.lat,
      e.lon,
      e.minimum,
      e.active
    );
    return db.queryForMap(
      "update markets set name=?,district=?,state=?,lat=?,lon=?,minimum=?,active=?,updated_at=now() where id=? returning *",
      e.name.trim(),
      e.district.trim(),
      e.state.trim(),
      e.lat,
      e.lon,
      e.minimum,
      e.active,
      e.id
    );
  }

  record Quote(
    @NotBlank String commodity,
    @NotBlank String market,
    @NotBlank String district,
    @NotBlank String state,
    String variety,
    @NotNull LocalDate date,
    @NotNull BigDecimal low,
    @NotNull BigDecimal high,
    @NotNull BigDecimal modal
  ) {}

  record Batch(
    @NotBlank @Size(max = 200) String source,
    @NotEmpty @Size(max = 5000) List<@NotNull @Valid Quote> items
  ) {}

  @PostMapping("/prices/import")
  Object ingest(@RequestBody @Valid Batch batch) {
    try {
      return tx.execute(status -> {
        int count = 0;
        for (Quote q : batch.items)
          count += db.queryForObject(
            "select ingest(?,?,?,?,?,?,?,?,?,?,false)",
            Integer.class,
            q.commodity.trim(),
            q.market.trim(),
            q.district.trim(),
            q.state.trim(),
            q.variety == null ? "" : q.variety.trim(),
            q.date,
            q.low,
            q.high,
            q.modal,
            batch.source.trim()
          );
        db.update(
          "insert into ingestion_logs(source,status,rows) values(?,'OK',?)",
          batch.source,
          count
        );
        return Map.of("changed", count);
      });
    } catch (org.springframework.dao.DataAccessException e) {
      db.update(
        "insert into ingestion_logs(source,status,rows,message) values(?,'FAILED',0,'Invalid price batch')",
        batch.source
      );
      throw new IllegalArgumentException();
    }
  }
}
