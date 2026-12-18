-- Explicit opt-in for lifecycle (non-transactional) emails. Defaults to FALSE: nobody is enrolled by this migration.
alter table profiles add column if not exists lifecycle_emails boolean not null default false;
