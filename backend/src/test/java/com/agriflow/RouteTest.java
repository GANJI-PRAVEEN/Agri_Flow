package com.agriflow;

import com.agriflow.service.Routes;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.util.ReflectionTestUtils;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class RouteTest {
  @Test
  void requestsTheReturnLegAndRejectsMissingRoutes() throws Exception {
    var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    var requested = new AtomicReference<String>();
    server.createContext("/", exchange -> {
      String path = exchange.getRequestURI().getPath();
      requested.set(path);
      String body = path.equals("/search")
        ? "[{\"lon\":\"79.1\",\"lat\":\"17.2\",\"display_name\":\"Test origin\"}]"
        : path.contains("80.5") ? "{\"code\":\"Ok\",\"routes\":[{\"distance\":100250}]}"
        : "{\"code\":\"NoRoute\"}";
      byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
      exchange.getResponseHeaders().set("Content-Type", "application/json");
      exchange.sendResponseHeaders(200, bytes.length);
      try (var stream = exchange.getResponseBody()) { stream.write(bytes); }
    });
    server.start();
    try {
      var routes = new Routes(mock(JdbcTemplate.class));
      String base = "http://127.0.0.1:" + server.getAddress().getPort();
      ReflectionTestUtils.setField(routes, "geo", base);
      ReflectionTestUtils.setField(routes, "osrm", base);
      ReflectionTestUtils.setField(routes, "agent", "AgriFlowTest");
      var from = routes.origin("Test village");
      var km = routes.distance(from, Map.of("lon",80.5,"lat",18.3));
      assertEquals("100.250", km.orElseThrow().toPlainString());
      assertEquals("/route/v1/driving/79.1,17.2;80.5,18.3;79.1,17.2", requested.get());
      assertTrue(routes.distance(from, Map.of("lon",82.5,"lat",18.3)).isEmpty());
      assertTrue(routes.distance(from, Map.of()).isEmpty());
    } finally {
      server.stop(0);
    }
  }
}
