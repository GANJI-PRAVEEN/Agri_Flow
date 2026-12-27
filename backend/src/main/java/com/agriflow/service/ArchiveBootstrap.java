package com.agriflow.service;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.StringJoiner;
import java.util.zip.GZIPInputStream;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** One atomic, opt-in release import. Never exports local users or analysis history. */
@Component
@ConditionalOnProperty(name = "IMPORT_TELANGANA_HISTORY", havingValue = "true")
public class ArchiveBootstrap implements ApplicationRunner {
  private static final String SOURCE = "AGMARKNET · Kaggle (Adrian McMahon v1)";
  private static final String RELEASE = "telangana-v1";
  private final JdbcTemplate db;

  public ArchiveBootstrap(JdbcTemplate db) {
    this.db = db;
  }

  @Override
  @Transactional(rollbackFor = Exception.class)
  public void run(ApplicationArguments args) throws Exception {
    db.execute("select pg_advisory_xact_lock(61781204)");
    if (Boolean.TRUE.equals(db.queryForObject("""
        select exists(select 1 from ingestion_logs
        where source=? and status='OK' and message=?)
        """, Boolean.class, SOURCE, RELEASE))) return;

    int total = 0;
    int changed = 0;
    var archive = new ClassPathResource("telangana.jsonl.gz");
    try (var input = new BufferedReader(new InputStreamReader(
        new GZIPInputStream(archive.getInputStream()), StandardCharsets.UTF_8))) {
      var batch = new StringJoiner(",", "[", "]");
      for (String line; (line = input.readLine()) != null;) {
        batch.add(line);
        if (++total % 500 == 0) {
          changed += insert(batch);
          batch = new StringJoiner(",", "[", "]");
        }
      }
      changed += insert(batch);
    }
    if (total != 44606) throw new IllegalStateException("Incomplete Telangana archive");
    db.update("insert into ingestion_logs(source,status,rows,message) values(?,'OK',?,?)",
        SOURCE, changed, RELEASE);
  }

  private int insert(StringJoiner batch) {
    return db.queryForObject("""
      select coalesce(sum(ingest(r->>0,r->>1,r->>2,r->>3,r->>4,(r->>5)::date,
        (r->>6)::numeric(14,6),(r->>7)::numeric(14,6),(r->>8)::numeric(14,6),?,false)),0)
      from jsonb_array_elements(?::jsonb) r
      """, Integer.class, SOURCE, batch.toString());
  }
}
