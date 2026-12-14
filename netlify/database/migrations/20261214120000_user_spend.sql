-- What each person cost today, so one account cannot spend the whole daily budget.
create table user_spend (
  day date not null,
  user_id text not null,
  usd numeric not null default 0,
  primary key (day, user_id)
);
