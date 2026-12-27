package com.agriflow.controller;

import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class Catalog {

  final JdbcTemplate db;

  @Value("${app.demo}")
  boolean demo;

  @Value("${app.age}")
  int age;

  public Catalog(JdbcTemplate db) {
    this.db = db;
  }

  @GetMapping("/markets")
  Object markets() {
    return db.queryForList("""
      select * from markets where active and
      (id in (select market_id from quotes where demo=?)
       or not exists (select 1 from market_prices where market_id=markets.id))
      order by name
      """, demo);
  }

  @GetMapping("/commodities")
  Object crops() {
    return db.queryForList(
      """
      select * from commodities where active and
      (id in (select commodity_id from quotes where demo=?)
       or not exists (select 1 from market_prices where commodity_id=commodities.id))
      order by name
      """, demo
    );
  }

  @GetMapping("/markets/{id}")
  Object market(@PathVariable long id) {
    return db.queryForMap("select * from markets where active and id=?", id);
  }

  @GetMapping("/commodities/{id}")
  Object crop(@PathVariable long id) {
    return db.queryForMap(
      "select * from commodities where active and id=?",
      id
    );
  }

  public static int limit(int size) {
    if (size < 1 || size > 500) throw new IllegalArgumentException();
    return size;
  }

  public static long offset(int page, int size) {
    if (page < 0) throw new IllegalArgumentException();
    return (long) page * limit(size);
  }

  @GetMapping("/prices/trend")
  Object trend(@RequestParam long commodity, @RequestParam(required=false) Long market,
               @RequestParam(defaultValue="Daily") String period) {
    String unit = switch (period) {
      case "Daily" -> "day";
      case "Weekly" -> "week";
      case "Monthly" -> "month";
      default -> throw new IllegalArgumentException();
    };
    return db.queryForList("""
      select date_trunc(?,price_date::timestamp)::date price_date, avg(modal) modal,
        min(price_date) first_date, max(price_date) last_date, count(*) reports,
        string_agg(distinct source, ', ') source, max(updated_at) updated_at
      from quotes where demo=? and commodity_id=? and (cast(? as bigint) is null or market_id=?)
      group by 1 order by 1
      """,unit,demo,commodity,market,market);
  }

  @GetMapping({
    "/prices",
    "/prices/latest",
    "/prices/history",
    "/prices/compare",
  })
  Object prices(
    jakarta.servlet.http.HttpServletRequest request,
    @RequestParam(required = false) Long commodity,
    @RequestParam(required = false) Long market,
    @RequestParam(required = false) String state,
    @RequestParam(required = false) String district,
    @RequestParam(required = false) LocalDate date,
    @RequestParam(required = false) LocalDate from,
    @RequestParam(defaultValue = "0") int page,
    @RequestParam(defaultValue = "100") int size
  ) {
    StringBuilder where = new StringBuilder(
      "select * from quotes where demo=?"
    );
    List<Object> args = new ArrayList<>();
    args.add(demo);
    Object[] values = { commodity, market, state, district, date, from };
    String[] expressions = {
      "commodity_id=",
      "market_id=",
      "state=",
      "district=",
      "price_date=",
      "price_date>=",
    };
    for (int i = 0; i < values.length; i++) if (values[i] != null) {
      where.append(" and ").append(expressions[i]).append("?");
      args.add(values[i]);
    }
    boolean latest = request.getRequestURI().matches(".*/(latest|compare)$");
    String query = latest
      ? "select distinct on(market_id,commodity_id,variety) * from (" +
        where +
        ") t order by market_id,commodity_id,variety,price_date desc,updated_at desc,id desc"
      : where.toString();
    args.add(limit(size));
    args.add(offset(page, size));
    var rows = db.queryForList(
      "select *, count(*) over() total from (" +
        query +
        ") q order by price_date desc,updated_at desc,id desc limit ? offset ?",
      args.toArray()
    );
    return Map.of(
      "items",
      rows,
      "total",
      rows.isEmpty() ? 0 : rows.get(0).get("total"),
      "demo",
      demo,
      "maxAge",
      age,
      "today",
      LocalDate.now(ZoneId.of("Asia/Kolkata"))
    );
  }
}
