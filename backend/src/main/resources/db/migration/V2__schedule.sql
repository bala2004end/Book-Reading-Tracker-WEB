alter table user_settings add column next_check datetime(6) null;
create index settings_due on user_settings(next_check);
create index email_pending on notifications(mailed);
