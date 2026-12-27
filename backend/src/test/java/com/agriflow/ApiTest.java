package com.agriflow;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = { "app.demo=true", "app.age=365" })
@AutoConfigureMockMvc
@Transactional
@EnabledIfEnvironmentVariable(named = "TEST_POSTGRES", matches = "true")
class ApiTest {

  @Autowired
  MockMvc api;

  @Autowired
  ObjectMapper json;

  @Test
  void farmerFlow() throws Exception {
    String body = """
    {"email":"test-ACCOUNT@example.org","password":"sample-test-only","profile":{"name":"Test","phone":"9000000000","village":"Nalgonda","district":"Nalgonda","state":"Telangana","pincode":"508001"}}
    """.replace("ACCOUNT", java.util.UUID.randomUUID().toString());
    api
      .perform(
        post("/api/auth/register").contentType("application/json").content(body)
      )
      .andExpect(status().isCreated());
    var response = api
      .perform(
        post("/api/auth/login").contentType("application/json").content(body)
      )
      .andExpect(status().isOk())
      .andReturn();
    String jwt =
      "Bearer " +
      json
        .readTree(response.getResponse().getContentAsString())
        .get("token")
        .asText();
    api
      .perform(get("/api/admin/dashboard").header("Authorization", jwt))
      .andExpect(status().isForbidden());
    api
      .perform(get("/api/farmer/profile"))
      .andExpect(status().isUnauthorized());
    api
      .perform(get("/api/farmer/profile").header("Authorization", jwt))
      .andExpect(jsonPath("$.name").value("Test"));
    api
      .perform(
        post("/api/recommendations/analyze")
          .header("Authorization", jwt)
          .contentType("application/json")
          .content("{}")
      )
      .andExpect(status().isBadRequest());
    var quotes = api
      .perform(get("/api/prices/latest?district=Nalgonda&size=1"))
      .andExpect(jsonPath("$.items.length()").value(1))
      .andExpect(jsonPath("$.items[0].district").value("Nalgonda"))
      .andReturn();
    long crop = json
      .readTree(quotes.getResponse().getContentAsString())
      .at("/items/0/commodity_id")
      .asLong();
    String input = """
    {"commodity":%d,"vehicle":"Truck","quantity":1000,"location":"508001","rate":15,"loading":0,"unloading":0,"other":500}
    """.formatted(crop);
    api
      .perform(
        post("/api/recommendations/analyze")
          .header("Authorization", jwt)
          .contentType("application/json")
          .content(input)
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.snapshot.results.length()").value(5));
    api
      .perform(get("/api/recommendations/history").header("Authorization", jwt))
      .andExpect(jsonPath("$[0].snapshot.results.length()").value(5));
  }
}
