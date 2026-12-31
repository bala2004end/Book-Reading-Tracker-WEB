create table users (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  name varchar(255) not null,
  email varchar(255) not null,
  password varchar(255) not null,
  version int not null,
  unique(email)
);
create table books (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  title varchar(255) not null,
  author varchar(255) not null,
  pages int not null,
  start_date date not null,
  days int not null,
  category varchar(255),
  cover longtext,
  purchased date,
  reason text,
  goal text,
  paused bit not null,
  unique(id,user_id), check(days>=5 and pages>0)
);
create table reading_logs (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  book_id bigint not null,
  date date not null,
  pages int not null,
  first_page int,
  last_page int,
  minutes int,
  summary text,
  notes text,
  quote text,
  foreign key(book_id,user_id) references books(id,user_id) on delete cascade,
  index(user_id,date), check(pages>0)
);
create table book_notes (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  book_id bigint not null,
  title varchar(255) not null,
  kind varchar(255) not null,
  body longtext not null,
  pinned bit not null,
  bookmarked bit not null,
  foreign key(book_id,user_id) references books(id,user_id) on delete cascade
);
create table learning_actions (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  book_id bigint not null,
  lesson text,
  importance text,
  application text,
  step text,
  target_date date,
  status varchar(255) not null,
  reflection text,
  foreign key(book_id,user_id) references books(id,user_id) on delete cascade
);
create table book_reviews (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  book_id bigint not null,
  rating int not null,
  review text,
  lesson text,
  recommend bit not null,
  influence text,
  foreign key(book_id,user_id) references books(id,user_id) on delete cascade,
  unique(book_id)
);
create table user_settings (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  zone varchar(255) not null,
  reminder_time varchar(255) not null,
  enabled bit not null,
  email_alerts bit not null,
  unique(user_id)
);
create table reading_streaks (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  current_count int not null,
  highest int not null,
  consecutive int not null,
  missed int not null,
  processed date not null,
  unique(user_id)
);
create table daily_reading_activity (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  date date not null,
  pages int not null,
  minutes int,
  unique(user_id,date)
);
create table notifications (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  event_key varchar(255) not null,
  message text not null,
  seen bit not null,
  mailed bit not null,
  unique(user_id,event_key)
);
create table achievements (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  name varchar(255) not null,
  unique(name)
);
create table user_achievements (
  id bigint auto_increment primary key,
  created_at datetime(6) not null,
  updated_at timestamp default current_timestamp on update current_timestamp,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  badge_id bigint not null,
  unique(user_id,badge_id), foreign key(badge_id) references achievements(id)
);
insert into achievements(name,created_at) values ('First Book Added',now()),
('First Reading Session',now()),
('5-Day Reading Streak',now()),
('7-Day Reading Streak',now()),
('15-Day Reading Streak',now()),
('30-Day Reading Streak',now()),
('100 Pages Read',now()),
('500 Pages Read',now()),
('1,000 Pages Read',now()),
('First Book Completed',now()),
('5 Books Completed',now()),
('Knowledge Collector',now()),
('Real-Life Learner',now());
