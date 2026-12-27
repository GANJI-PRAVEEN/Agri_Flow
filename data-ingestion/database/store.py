import psycopg


def run(source, collect):
    if not source.strip() or source.strip().lower() == "demo":
        raise ValueError("Provide a source")
    with psycopg.connect(autocommit=True) as db:
        job = db.execute("insert into ingestion_logs(source,status,rows) values(%s,'RUNNING',0) returning id",
                         (source,)).fetchone()[0]
        try:
            frame = collect()
            with db.transaction():
                db.execute("""create temporary table incoming(
                    c text,m text,d text,s text,v text,dt date,
                    l numeric(14,6),h numeric(14,6),p numeric(14,6)
                    ) on commit drop""")
                with db.cursor() as cur, cur.copy("copy incoming from stdin") as stream:
                    for row in frame.itertuples(index=False, name=None):
                        stream.write_row(row)
                changed = db.execute(
                    "select sum(ingest(c,m,d,s,v,dt,l,h,p,%s,false)) from incoming",
                    (source,)).fetchone()[0]
                db.execute("update ingestion_logs set status='OK',rows=%s where id=%s", (changed, job))
            print(f"{len(frame)} valid records, {changed} changed", flush=True)
        except Exception as exc:
            db.execute("update ingestion_logs set status='FAILED',message=%s where id=%s",
                       (type(exc).__name__, job))
            raise
