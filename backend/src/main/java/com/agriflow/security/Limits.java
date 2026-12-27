package com.agriflow.security;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class Limits extends OncePerRequestFilter {

  private final Map<String, Integer> counts = new HashMap<>();
  private long minute;

  synchronized boolean exceeded(String key, int limit) {
    long now = System.currentTimeMillis() / 60000;
    if (now != minute) {
      counts.clear();
      minute = now;
    }
    return counts.merge(key, 1, Integer::sum) > limit;
  }

  protected void doFilterInternal(
    HttpServletRequest req,
    HttpServletResponse res,
    FilterChain chain
  ) throws IOException, ServletException {
    String path = req.getRequestURI();
    if ("/health".equals(path)) {
      chain.doFilter(req, res);
      return;
    }
    boolean heavy =
      path.startsWith("/api/auth/") ||
      path.endsWith("/analyze") ||
      path.endsWith("/nearby");
    if (exceeded(req.getRemoteAddr() + heavy, heavy ? 20 : 300)) {
      res.setStatus(429);
      res.setContentType("application/json");
      res.getWriter().write("{\"message\":\"Please retry in one minute\"}");
      return;
    }
    chain.doFilter(req, res);
  }
}
