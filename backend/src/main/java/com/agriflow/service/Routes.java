package com.agriflow.service;

import static org.springframework.http.HttpStatus.*;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.*;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

@Service
public class Routes {

  public record Origin(String coordinates, String description) {}

  @Value("${app.demo}")
  boolean demo;

  @Value("${app.geocoder}")
  String geo;

  @Value("${app.routing}")
  String osrm;

  @Value("${app.agent}")
  String agent;

  final RestClient http;
  final JdbcTemplate db;

  public Routes(JdbcTemplate db) {
    this.db = db;
    var factory = new JdkClientHttpRequestFactory(
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build()
    );
    factory.setReadTimeout(Duration.ofSeconds(5));
    http = RestClient.builder().requestFactory(factory).build();
  }

  public Origin origin(String location) {
    if (demo) {
      if (
        !location.trim().matches("(?i)Nalgonda|508001")
      ) throw new ResponseStatusException(
        BAD_REQUEST,
        "Demo routes start in Nalgonda or 508001"
      );
      return new Origin("", "Demo round trips from Nalgonda");
    }
    if (geo.isBlank() || osrm.isBlank()) throw new ResponseStatusException(
      SERVICE_UNAVAILABLE,
      "Road routing is not configured"
    );
    try {
      var list = http
        .get()
        .uri(
          geo + "/search?q={q}&countrycodes=in&format=jsonv2&limit=1",
          location
        )
        .header("User-Agent", agent)
        .retrieve()
        .body(JsonNode.class);
      if (list.isEmpty()) throw new ResponseStatusException(
        BAD_REQUEST,
        "Location not found. Include district and state."
      );
      var x = list.get(0);
      return new Origin(
        x.required("lon").asText() + "," + x.required("lat").asText(),
        x.required("display_name").asText()
      );
    } catch (ResponseStatusException e) {
      throw e;
    } catch (Exception e) {
      throw new ResponseStatusException(
        SERVICE_UNAVAILABLE,
        "Location lookup failed"
      );
    }
  }

  public Optional<BigDecimal> distance(Origin origin, Map<String, Object> m) {
    if (demo) return db
      .queryForList(
        "select round_km from demo_routes where market_id=?",
        BigDecimal.class,
        m.get("market_id")
      )
      .stream()
      .findFirst();
    if (m.get("lat") == null) return Optional.empty();
    try {
      String points =
        origin.coordinates +
        ";" +
        m.get("lon") +
        "," +
        m.get("lat") +
        ";" +
        origin.coordinates;
      var result = http
        .get()
        .uri(osrm + "/route/v1/driving/" + points + "?overview=false")
        .header("User-Agent", agent)
        .retrieve()
        .body(JsonNode.class);
      if (!"Ok".equals(result.path("code").asText())) return Optional.empty();
      var meters = result.path("routes").path(0).path("distance");
      if (!meters.isNumber() || meters.asDouble() <= 0) return Optional.empty();
      return Optional.of(
        meters.decimalValue().movePointLeft(3).setScale(3, RoundingMode.HALF_UP)
      );
    } catch (Exception e) {
      return Optional.empty();
    }
  }
}
