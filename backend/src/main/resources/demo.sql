-- Synthetic examples only. Deliberately static after first load.
select ingest(c,m,d,'Telangana','Standard',(now() at time zone 'Asia/Kolkata')::date-i,
 val-2,val+3,val,'Demo',true)
from (values ('Tomato',22),('Onion',28),('Potato',19),('Green Chilli',46),('Brinjal',32),('Maize',24)) crops(c,b)
cross join (values ('Nalgonda','Nalgonda',0),('Miryalaguda','Nalgonda',2),('Suryapet','Suryapet',4),('Bowenpally','Hyderabad',5),('Warangal','Warangal',3)) markets(m,d,k)
cross join generate_series(29,0,-1) i
cross join lateral (select round((b+k-i*.14+1.3*sin(i*.72+k)+.8*cos(i*1.9+b))::numeric,2) val) x;
insert into demo_routes select id,case name when 'Nalgonda' then 12 when 'Miryalaguda' then 88 when 'Suryapet' then 96 when 'Bowenpally' then 244 else 302 end from markets where state='Telangana' and name in ('Nalgonda','Miryalaguda','Suryapet','Bowenpally','Warangal') on conflict do nothing;
insert into ingestion_logs(source,status,rows) values ('Demo','OK',900);
