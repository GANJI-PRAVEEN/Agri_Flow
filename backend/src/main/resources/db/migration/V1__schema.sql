create table users(
 id bigserial primary key, email text unique not null, password text not null,
 role text not null check(role in ('FARMER','ADMIN')), created_at timestamptz default now());
create table farmer_profiles(
 user_id bigint primary key references users, name text not null, phone text not null,
 village text not null,district text not null,state text not null,pincode text not null,updated_at timestamptz default now());
create table commodities(
 id bigserial primary key,name text unique not null, active boolean default true,updated_at timestamptz default now());
create table markets(
 id bigserial primary key,name text not null,district text not null,state text not null,
 lat double precision check(lat between -90 and 90),lon double precision check(lon between -180 and 180),
 minimum numeric default 0 check(minimum>=0),active boolean default true,updated_at timestamptz default now(),
 unique(name,district,state), check((lat is null)=(lon is null)));
create table price_sources(id bigserial primary key,name text unique not null,demo boolean not null);
create table market_prices(
 id bigserial primary key,market_id bigint not null references markets,commodity_id bigint not null references commodities,
 source_id bigint not null references price_sources,variety text not null,price_date date not null,
 low numeric(14,6) not null,high numeric(14,6) not null,modal numeric(14,6) not null,
 created_at timestamptz default now(),updated_at timestamptz default now(),
 check(low>0 and low<=modal and modal<=high),
 unique(market_id,commodity_id,source_id,variety,price_date));
create index price_dates on market_prices(commodity_id,price_date desc,market_id);
create index recent_prices on market_prices(price_date desc, updated_at desc);
create table farmer_analyses(id bigserial primary key,user_id bigint not null references users,
 snapshot jsonb not null,created_at timestamptz default now());
create index saved on farmer_analyses(user_id,id desc);
create table ingestion_logs(id bigserial primary key,source text not null,status text not null,rows integer not null,
 message text,created_at timestamptz default now());
create table demo_routes(market_id bigint primary key references markets, round_km numeric not null check(round_km>0));

create function ingest(c text,m text,d text,s text,v text,dt date,l numeric,h numeric,p numeric,src text,fixture boolean)
returns int language plpgsql as $$
declare mid bigint; cid bigint; sid bigint; n int;
begin
 if least(length(trim(c)),length(trim(m)),length(trim(d)),length(trim(s)),length(trim(src)))<1
 or dt>(now() at time zone 'Asia/Kolkata')::date or dt<date '1900-01-01'
 or h>=100000000 or h::text='NaN' or fixture<>(src='Demo') then raise exception 'Invalid observation'; end if;
 insert into commodities(name) values(c) on conflict do nothing;
 select id into cid from commodities where name=c;
 insert into markets(name,district,state) values(m,d,s) on conflict do nothing;
 select id into mid from markets where name=m and district=d and state=s;
 insert into price_sources(name,demo) values(src,fixture) on conflict do nothing;
 select id into sid from price_sources where name=src;
 insert into market_prices(market_id,commodity_id,source_id,variety,price_date,low,high,modal)
 values(mid,cid,sid,v,dt,l,h,p)
 on conflict(market_id,commodity_id,source_id,variety,price_date) do update
 set low=l,high=h,modal=p,updated_at=now()
 where (market_prices.low,market_prices.high,market_prices.modal) is distinct from (l,h,p);
 get diagnostics n=row_count; return n;
end $$;

create view quotes as
 select p.*,m.name market,m.state,m.district,m.minimum,m.lat,m.lon,c.name commodity,s.name source,s.demo
 from market_prices p join markets m on p.market_id=m.id join commodities c on c.id=p.commodity_id
 join price_sources s on s.id=p.source_id where m.active and c.active;
