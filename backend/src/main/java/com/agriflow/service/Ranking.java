package com.agriflow.service;

import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class Ranking {

  public record Input(
    @NotBlank @Size(max = 150) String location,
    @Positive long commodity,
    @Size(max = 150) String variety,
    @NotNull @Positive @Digits(integer = 8, fraction = 3) BigDecimal quantity,
    @NotBlank @Size(max = 50) String vehicle,
    @NotNull @Positive @Digits(integer = 6, fraction = 2) BigDecimal rate,
    @NotNull
    @PositiveOrZero
    @Digits(integer = 9, fraction = 2)
    BigDecimal loading,
    @NotNull
    @PositiveOrZero
    @Digits(integer = 9, fraction = 2)
    BigDecimal unloading,
    @NotNull @PositiveOrZero @Digits(integer = 9, fraction = 2) BigDecimal other
  ) {}

  public record Result(
    Map<String, Object> quote,
    BigDecimal km,
    BigDecimal revenue,
    BigDecimal transport,
    BigDecimal extras,
    BigDecimal expenses,
    BigDecimal net,
    BigDecimal perKg
  ) {}

  public record Analysis(
    Input input,
    String origin,
    List<Result> results,
    List<String> warnings,
    BigDecimal difference,
    String explanation
  ) {}

  final JdbcTemplate db;
  final Routes routes;
  final int age;
  final boolean demo;

  public Ranking(
    JdbcTemplate db,
    Routes routes,
    @Value("${app.age}") int age,
    @Value("${app.demo}") boolean demo
  ) {
    this.db = db;
    this.routes = routes;
    this.age = age;
    this.demo = demo;
  }

  static BigDecimal money(BigDecimal n) {
    return n.setScale(2, RoundingMode.HALF_UP);
  }

  public static Result compute(Input in, Map<String, Object> q, BigDecimal km) {
    var revenue = money(in.quantity.multiply((BigDecimal) q.get("modal")));
    var transport = money(km.multiply(in.rate));
    var extra = in.loading.add(in.unloading).add(in.other);
    var costs = transport.add(extra);
    var net = revenue.subtract(costs);
    return new Result(
      q,
      km,
      revenue,
      transport,
      extra,
      costs,
      net,
      net.divide(in.quantity, 2, RoundingMode.HALF_UP)
    );
  }

  public Analysis analyze(Input in) {
    var today = LocalDate.now(ZoneId.of("Asia/Kolkata"));
    var rows = db.queryForList(
      """
      select distinct on (market_id) * from quotes where not archived and demo=? and commodity_id=? and (cast(? as text) is null or variety=?)
      order by market_id,price_date desc,updated_at desc,id desc
      """,
      demo,
      in.commodity,
      in.variety,
      in.variety
    );
    var warnings = new ArrayList<String>();
    var results = new ArrayList<Result>();
    if (rows.isEmpty()) return new Analysis(in, in.location, results,
      List.of("No non-archived prices available for this crop and variety."),
      null, "No eligible markets.");
    var origin = routes.origin(in.location);
    for (var q : rows) {
      String market = q.get("market") + " — ";
      LocalDate day = ((java.sql.Date) q.get("price_date")).toLocalDate();
      if (
        day.isBefore(today.minusDays(age)) || day.isAfter(today)
      ) warnings.add(market + "unusable price date " + day);
      else if (
        in.quantity.compareTo((BigDecimal) q.get("minimum")) < 0
      ) warnings.add(market + "minimum " + q.get("minimum") + " kg");
      else routes
        .distance(origin, q)
        .ifPresentOrElse(
          km -> results.add(compute(in, q, km)),
          () -> warnings.add(market + "road distance unavailable")
        );
    }
    results.sort(Comparator.comparing(Result::net).reversed());
    var gap =
      results.size() > 1
        ? results.get(0).net.subtract(results.get(1).net)
        : null;
    String why = results.isEmpty()
      ? "No eligible markets."
      : results.get(0).net.signum() <= 0
        ? "No profitable option."
        : gap == null
          ? "Only one eligible market. Compare more prices before selling."
          : gap.signum() == 0
            ? "The top markets tie after expenses."
            : results.get(0).quote.get("market") +
              " earns ₹" +
              gap +
              " more than " +
              results.get(1).quote.get("market") +
              " after round-trip transport and fees.";
    return new Analysis(in, origin.description(), results, warnings, gap, why);
  }
}
