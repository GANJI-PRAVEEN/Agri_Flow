package com.agriflow;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.agriflow.service.*;
import java.math.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class RankingTest {

  static BigDecimal n(int i) {
    return BigDecimal.valueOf(i);
  }

  Ranking.Input lot = new Ranking.Input(
    "Nalgonda",
    1,
    "Standard",
    n(1000),
    "Truck",
    n(15),
    n(200),
    n(100),
    n(200)
  );

  @Test
  void example() {
    var a = Ranking.compute(lot, Map.of("modal", n(20)), n(100));
    var b = Ranking.compute(lot, Map.of("modal", n(22)), n(200));
    assertEquals("1500.00", a.transport().toString());
    assertEquals("3000.00", b.transport().toString());
    assertEquals("18000.00", a.net().toString());
    assertEquals("18500.00", b.net().toString());
    assertEquals("18.50", b.perKg().toString());
    assertEquals("500.00", b.net().subtract(a.net()).toString());
  }

  @Test
  void staleQuotesAndSmallLotsSkipRouting() {
    var db = mock(JdbcTemplate.class);
    var routes = mock(Routes.class);
    var origin = new Routes.Origin("", "test");
    when(routes.origin("Nalgonda")).thenReturn(origin);
    var today = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"));
    when(
      db.queryForList(
        anyString(),
        eq(true),
        eq(1L),
        eq("Standard"),
        eq("Standard")
      )
    ).thenReturn(
      List.of(
        Map.of(
          "market",
          "Old",
          "price_date",
          java.sql.Date.valueOf(today.minusDays(4))
        ),
        Map.of(
          "market",
          "Bulk",
          "price_date",
          java.sql.Date.valueOf(today),
          "minimum",
          n(2000)
        )
      )
    );
    var result = new Ranking(db, routes, 3, true).analyze(lot);
    assertTrue(result.results().isEmpty());
    assertEquals(2, result.warnings().size());
    verify(routes, never()).distance(any(), any());
  }
}
