alter table price_sources add column archived boolean
 generated always as (name like 'AGMARKNET · Kaggle (%') stored;

create or replace view quotes as
 select p.*,m.name market,m.state,m.district,m.minimum,m.lat,m.lon,c.name commodity,
 s.name source,s.demo,s.archived
 from market_prices p join markets m on p.market_id=m.id join commodities c on c.id=p.commodity_id
 join price_sources s on s.id=p.source_id where m.active and c.active;
