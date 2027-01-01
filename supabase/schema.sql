-- Moonshine Supabase schema. To set up sync:
-- 1) Supabase SQL editor: paste this whole file and Run. 2) Auth: disable sign-ups,
-- create exactly two users. 3) Insert profiles rows mapping auth uuid -> display_name
-- ('sunshine'/'moonshine'). 4) Storage: create bucket 'attachments'. Anonymous key only
-- ever ships in apps; service_role key stays in the Apps Script (M3), never in the repo.

create extension if not exists pgcrypto;

create table if not exists profiles (auth_id uuid primary key, display_name text not null unique, reminder_json text not null default '{}', settings_json text not null default '{}', created_at text not null default to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"'));

create table if not exists spaces (id text primary key, name text not null, color text not null default '#6d28d9', icon text not null default '', sort_order int not null default 0, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists folders (id text primary key, space_id text references spaces(id), parent_id text references folders(id), name text not null, color text not null default '#8b5cf6', sort_order int not null default 0, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists tags (id text primary key, name text not null, color text not null default '#8b5cf6', created_at text not null, updated_at text not null, deleted_at text);
create table if not exists priorities (id text primary key, key text not null unique, name_en text not null, name_pt text not null, color text not null, rank int not null default 0, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists item_types (id text primary key, key text not null unique, name_en text not null, name_pt text not null, icon text not null default '', color text not null default '#6d28d9', builtin int not null default 0, sort_order int not null default 0, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists custom_fields (id text primary key, item_type_id text references item_types(id), key text not null, name_en text not null, name_pt text not null, kind text not null default 'text', options_json text not null default '[]', required int not null default 0, sort_order int not null default 0, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists stages (id text primary key, item_type_id text references item_types(id), name_en text not null, name_pt text not null, color text not null default '#8b5cf6', sort_order int not null default 0, is_done int not null default 0, project_id text, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists items (id text primary key, type_id text not null references item_types(id), space_id text references spaces(id), folder_id text references folders(id), project_id text, parent_item_id text references items(id), title text not null, notes text not null default '', stage_id text references stages(id), priority_id text references priorities(id), privacy text not null default 'full', assignee text not null default 'sunshine', owner_id text not null default 'sunshine', source_item_id text, start_at text, end_at text, due_at text, all_day int not null default 0, timezone text not null default 'Europe/Lisbon', estimate_minutes int, travel_before_min int not null default 0, travel_after_min int not null default 0, location text not null default '', energy_level int, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists item_tags (item_id text not null references items(id), tag_id text not null references tags(id), primary key (item_id, tag_id));
create table if not exists item_field_values (id text primary key, item_id text not null references items(id), field_id text not null references custom_fields(id), value_text text, value_number double precision, value_date text, value_bool int, unique (item_id, field_id));
create table if not exists recurrence_rules (id text primary key, item_id text not null unique references items(id), freq text not null, interval int not null default 1, weekdays_json text not null default '[]', until_date text, count_limit int, timezone text not null default 'Europe/Lisbon');
create table if not exists recurrence_exceptions (id text primary key, item_id text not null references items(id), occurrence_date text not null, action text not null default 'skip', new_start_at text, unique (item_id, occurrence_date));
create table if not exists change_history (id text primary key, entity_table text not null, entity_id text not null, field text not null, old_json text, new_json text, changed_by text not null, changed_at text not null, device_id text not null default '', change_id text not null unique);
create table if not exists clients (id text primary key, name text not null, contact text not null default '', notes text not null default '', created_at text not null, updated_at text not null, deleted_at text);
create table if not exists project_details (item_id text primary key references items(id), client_id text references clients(id), goal text not null default '', scope text not null default '', definition_of_done text not null default '', where_left_off text not null default '', next_step_item_id text, focus_mode int not null default 0, time_budget_minutes int, health_override text, health_reason text not null default '', created_at text not null, updated_at text not null);
create table if not exists project_blockers (id text primary key, project_id text not null references items(id), kind text not null default 'blocker', text text not null, item_id text, waiting_on text not null default '', resolved int not null default 0, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists project_ideas (id text primary key, project_id text not null references items(id), text text not null, done int not null default 0, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists project_decisions (id text primary key, project_id text not null references items(id), decision text not null, reason text not null default '', created_at text not null, updated_at text not null, deleted_at text);
create table if not exists project_journal (id text primary key, project_id text not null references items(id), entry_date text not null, text text not null, is_review int not null default 0, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists time_entries (id text primary key, item_id text references items(id), project_id text, user_id text not null, start_at text, end_at text, minutes int not null default 0, note text not null default '', created_at text not null, updated_at text not null, deleted_at text);
create table if not exists money_entries (id text primary key, kind text not null, amount_cents int not null, currency text not null default 'EUR', payer_id text, project_id text, item_id text, date text not null, note text not null default '', created_at text not null, updated_at text not null, deleted_at text);
create table if not exists expense_splits (id text primary key, money_entry_id text not null references money_entries(id), user_id text not null, share_cents int not null, settled int not null default 0, created_at text not null, updated_at text not null);
create table if not exists grade_results (id text primary key, item_id text not null references items(id), score double precision not null check (score>=0 and score<=20), weight_percent double precision not null default 100, pass_mark_snapshot double precision, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists attendance_records (id text primary key, item_id text references items(id), user_id text not null, date text not null, status text not null default 'present', note text not null default '', created_at text not null, updated_at text not null, deleted_at text);
create table if not exists habit_logs (id text primary key, item_id text not null references items(id), user_id text not null, date text not null, done int not null default 0, value double precision, note text not null default '', created_at text not null, updated_at text not null, unique (item_id,user_id,date));
create table if not exists routine_logs (id text primary key, item_id text not null references items(id), user_id text not null, date text not null, completed int not null default 0, created_at text not null, updated_at text not null, unique (item_id,user_id,date));
create table if not exists checklist_items (id text primary key, item_id text not null references items(id), title text not null, done int not null default 0, assignee text, sort_order int not null default 0, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists item_dependencies (id text primary key, item_id text not null references items(id), depends_on_id text not null references items(id), created_at text not null, updated_at text not null, unique (item_id,depends_on_id));
create table if not exists templates (id text primary key, kind text not null, name text not null, payload_json text not null, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists attachments (id text primary key, item_id text not null references items(id), storage_path text not null, filename text not null, mime text not null default '', size_bytes int not null default 0, uploaded_by text not null, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists invites (id text primary key, item_id text references items(id), from_user text not null, to_user text not null, status text not null default 'pending', proposed_start text, proposed_end text, message text not null default '', created_at text not null, updated_at text not null, deleted_at text);
create table if not exists help_requests (id text primary key, item_id text not null references items(id), from_user text not null, to_user text not null, status text not null default 'pending', message text not null default '', created_at text not null, updated_at text not null, deleted_at text);
create table if not exists trip_details (item_id text primary key references items(id), destination text not null default '', budget_cents int, created_at text not null, updated_at text not null);
create table if not exists planning_sessions (id text primary key, user_id text not null, date text not null, notes text not null default '', outcome_json text not null default '{}', created_at text not null, updated_at text not null, deleted_at text);
create table if not exists notifications (id text primary key, user_id text not null, item_id text, kind text not null, payload_json text not null default '{}', read_at text, created_at text not null, updated_at text not null);
create table if not exists reminder_rules (id text primary key, user_id text not null, item_id text, trigger_key text not null, minutes_before int, channels_json text not null default '["email","inbox"]', enabled int not null default 1, created_at text not null, updated_at text not null, deleted_at text);
create table if not exists reminder_deliveries (id text primary key, batch_id text not null, user_id text not null, item_id text, kind text not null, status text not null default 'sent', sent_at text, created_at text not null, updated_at text not null);
create table if not exists devices (id text primary key, user_id text not null, platform text not null, app_version text not null default '', last_seen_at text, created_at text not null, updated_at text not null);

-- current display name helper
create or replace function current_display_name() returns text language sql stable as $$ select display_name from profiles where auth_id = auth.uid() $$;

-- RLS on everything
alter table spaces enable row level security;
alter table folders enable row level security;
alter table tags enable row level security;
alter table priorities enable row level security;
alter table item_types enable row level security;
alter table custom_fields enable row level security;
alter table stages enable row level security;
alter table items enable row level security;
alter table item_tags enable row level security;
alter table item_field_values enable row level security;
alter table recurrence_rules enable row level security;
alter table recurrence_exceptions enable row level security;
alter table change_history enable row level security;
alter table clients enable row level security;
alter table project_details enable row level security;
alter table project_blockers enable row level security;
alter table project_ideas enable row level security;
alter table project_decisions enable row level security;
alter table project_journal enable row level security;
alter table time_entries enable row level security;
alter table money_entries enable row level security;
alter table expense_splits enable row level security;
alter table grade_results enable row level security;
alter table attendance_records enable row level security;
alter table habit_logs enable row level security;
alter table routine_logs enable row level security;
alter table checklist_items enable row level security;
alter table item_dependencies enable row level security;
alter table templates enable row level security;
alter table attachments enable row level security;
alter table invites enable row level security;
alter table help_requests enable row level security;
alter table trip_details enable row level security;
alter table planning_sessions enable row level security;
alter table notifications enable row level security;
alter table reminder_rules enable row level security;
alter table reminder_deliveries enable row level security;
alter table devices enable row level security;
alter table profiles enable row level security;

-- profiles: own row only
drop policy if exists profiles_own on profiles;
create policy profiles_own on profiles for all using (auth_id = auth.uid()) with check (auth_id = auth.uid());

-- shared structure: any signed-in user (only the two accounts exist)
drop policy if exists spaces_shared on spaces;
create policy spaces_shared on spaces for all to authenticated using (true) with check (true);
drop policy if exists folders_shared on folders;
create policy folders_shared on folders for all to authenticated using (true) with check (true);
drop policy if exists tags_shared on tags;
create policy tags_shared on tags for all to authenticated using (true) with check (true);
drop policy if exists priorities_shared on priorities;
create policy priorities_shared on priorities for all to authenticated using (true) with check (true);
drop policy if exists item_types_shared on item_types;
create policy item_types_shared on item_types for all to authenticated using (true) with check (true);
drop policy if exists custom_fields_shared on custom_fields;
create policy custom_fields_shared on custom_fields for all to authenticated using (true) with check (true);
drop policy if exists stages_shared on stages;
create policy stages_shared on stages for all to authenticated using (true) with check (true);
drop policy if exists clients_shared on clients;
create policy clients_shared on clients for all to authenticated using (true) with check (true);
drop policy if exists templates_shared on templates;
create policy templates_shared on templates for all to authenticated using (true) with check (true);

-- items: privacy enforced here. 'busy' rows are visible, apps/emails mask the title (column masking needs a view; see docs/data-model.md).
drop policy if exists items_select on items;
create policy items_select on items for select to authenticated using (assignee='both' or owner_id=current_display_name() or assignee=current_display_name() or privacy in ('full','busy'));
drop policy if exists items_write on items;
create policy items_write on items for all to authenticated using (assignee='both' or owner_id=current_display_name() or assignee=current_display_name() or privacy='full') with check (assignee='both' or owner_id=current_display_name() or assignee=current_display_name() or privacy='full');

-- child rows follow their parent item visibility
drop policy if exists item_tags_parent on item_tags;
create policy item_tags_parent on item_tags for all to authenticated using (exists (select 1 from items i where i.id = item_tags.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = item_tags.item_id));
drop policy if exists item_field_values_parent on item_field_values;
create policy item_field_values_parent on item_field_values for all to authenticated using (exists (select 1 from items i where i.id = item_field_values.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = item_field_values.item_id));
drop policy if exists recurrence_rules_parent on recurrence_rules;
create policy recurrence_rules_parent on recurrence_rules for all to authenticated using (exists (select 1 from items i where i.id = recurrence_rules.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = recurrence_rules.item_id));
drop policy if exists recurrence_exceptions_parent on recurrence_exceptions;
create policy recurrence_exceptions_parent on recurrence_exceptions for all to authenticated using (exists (select 1 from items i where i.id = recurrence_exceptions.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = recurrence_exceptions.item_id));
drop policy if exists checklist_items_parent on checklist_items;
create policy checklist_items_parent on checklist_items for all to authenticated using (exists (select 1 from items i where i.id = checklist_items.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = checklist_items.item_id));
drop policy if exists item_dependencies_parent on item_dependencies;
create policy item_dependencies_parent on item_dependencies for all to authenticated using (exists (select 1 from items i where i.id = item_dependencies.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = item_dependencies.item_id));
drop policy if exists attachments_parent on attachments;
create policy attachments_parent on attachments for all to authenticated using (exists (select 1 from items i where i.id = attachments.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = attachments.item_id));
drop policy if exists grade_results_parent on grade_results;
create policy grade_results_parent on grade_results for all to authenticated using (exists (select 1 from items i where i.id = grade_results.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = grade_results.item_id));
drop policy if exists attendance_records_parent on attendance_records;
create policy attendance_records_parent on attendance_records for all to authenticated using (exists (select 1 from items i where i.id = attendance_records.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = attendance_records.item_id));
drop policy if exists project_blockers_parent on project_blockers;
create policy project_blockers_parent on project_blockers for all to authenticated using (exists (select 1 from items i where i.id = project_blockers.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = project_blockers.item_id));
drop policy if exists project_ideas_parent on project_ideas;
create policy project_ideas_parent on project_ideas for all to authenticated using (exists (select 1 from items i where i.id = project_ideas.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = project_ideas.item_id));
drop policy if exists project_decisions_parent on project_decisions;
create policy project_decisions_parent on project_decisions for all to authenticated using (exists (select 1 from items i where i.id = project_decisions.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = project_decisions.item_id));
drop policy if exists project_journal_parent on project_journal;
create policy project_journal_parent on project_journal for all to authenticated using (exists (select 1 from items i where i.id = project_journal.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = project_journal.item_id));

-- project detail rows follow the project item
drop policy if exists project_details_parent on project_details;
create policy project_details_parent on project_details for all to authenticated using (exists (select 1 from items i where i.id = project_details.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = project_details.item_id));
drop policy if exists trip_details_parent on trip_details;
create policy trip_details_parent on trip_details for all to authenticated using (exists (select 1 from items i where i.id = trip_details.item_id and (i.assignee='both' or i.owner_id=current_display_name() or i.assignee=current_display_name() or i.privacy='full'))) with check (exists (select 1 from items i where i.id = trip_details.item_id));

-- per-user tables
drop policy if exists time_entries_own on time_entries;
create policy time_entries_own on time_entries for all to authenticated using (user_id = current_display_name()) with check (user_id = current_display_name());
drop policy if exists habit_logs_own on habit_logs;
create policy habit_logs_own on habit_logs for all to authenticated using (user_id = current_display_name()) with check (user_id = current_display_name());
drop policy if exists routine_logs_own on routine_logs;
create policy routine_logs_own on routine_logs for all to authenticated using (user_id = current_display_name()) with check (user_id = current_display_name());
drop policy if exists notifications_own on notifications;
create policy notifications_own on notifications for all to authenticated using (user_id = current_display_name()) with check (user_id = current_display_name());
drop policy if exists reminder_rules_own on reminder_rules;
create policy reminder_rules_own on reminder_rules for all to authenticated using (user_id = current_display_name()) with check (user_id = current_display_name());
drop policy if exists reminder_deliveries_own on reminder_deliveries;
create policy reminder_deliveries_own on reminder_deliveries for all to authenticated using (user_id = current_display_name()) with check (user_id = current_display_name());
drop policy if exists planning_sessions_own on planning_sessions;
create policy planning_sessions_own on planning_sessions for all to authenticated using (user_id = current_display_name()) with check (user_id = current_display_name());
drop policy if exists devices_own on devices;
create policy devices_own on devices for all to authenticated using (user_id = current_display_name()) with check (user_id = current_display_name());

-- money, invites, help, splits, history: signed-in users (handles are per-row fields)
drop policy if exists money_entries_auth on money_entries;
create policy money_entries_auth on money_entries for all to authenticated using (true) with check (true);
drop policy if exists expense_splits_auth on expense_splits;
create policy expense_splits_auth on expense_splits for all to authenticated using (true) with check (true);
drop policy if exists invites_auth on invites;
create policy invites_auth on invites for all to authenticated using (true) with check (true);
drop policy if exists help_requests_auth on help_requests;
create policy help_requests_auth on help_requests for all to authenticated using (true) with check (true);
drop policy if exists change_history_auth on change_history;
create policy change_history_auth on change_history for all to authenticated using (true) with check (true);

-- attachments bucket policies (run after creating the bucket):
-- storage.objects: authenticated read/write on bucket 'attachments' only.

-- change_history triggers: log old/new per column on the main tables
create or replace function log_change() returns trigger language plpgsql as $$
declare k text; oldj jsonb := case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(old) end; newj jsonb := case when tg_op='DELETE' then null else to_jsonb(new) end;
begin
  if tg_op='DELETE' then
    insert into change_history(id,entity_table,entity_id,field,old_json,new_json,changed_by,changed_at,change_id) values (gen_random_uuid()::text, tg_table_name, old.id::text, '__deleted__', to_jsonb(old)::text, null, coalesce(current_display_name(),'system'), to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS.000"Z"'), gen_random_uuid()::text);
    return old;
  end if;
  for k in select jsonb_object_keys(newj) loop
    if tg_op='INSERT' or coalesce(oldj->>k,'') is distinct from coalesce(newj->>k,'') then
      insert into change_history(id,entity_table,entity_id,field,old_json,new_json,changed_by,changed_at,change_id) values (gen_random_uuid()::text, tg_table_name, new.id::text, k, (oldj->>k), (newj->>k), coalesce(current_display_name(),'system'), to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS.000"Z"'), gen_random_uuid()::text);
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists trg_items_history on items; create trigger trg_items_history after insert or update or delete on items for each row execute function log_change();
drop trigger if exists trg_spaces_history on spaces; create trigger trg_spaces_history after insert or update or delete on spaces for each row execute function log_change();
drop trigger if exists trg_folders_history on folders; create trigger trg_folders_history after insert or update or delete on folders for each row execute function log_change();
drop trigger if exists trg_tags_history on tags; create trigger trg_tags_history after insert or update or delete on tags for each row execute function log_change();
drop trigger if exists trg_priorities_history on priorities; create trigger trg_priorities_history after insert or update or delete on priorities for each row execute function log_change();
drop trigger if exists trg_item_types_history on item_types; create trigger trg_item_types_history after insert or update or delete on item_types for each row execute function log_change();
drop trigger if exists trg_custom_fields_history on custom_fields; create trigger trg_custom_fields_history after insert or update or delete on custom_fields for each row execute function log_change();
drop trigger if exists trg_stages_history on stages; create trigger trg_stages_history after insert or update or delete on stages for each row execute function log_change();


-- attachments storage bucket (idempotent) + object policies:
insert into storage.buckets (id, name, public) values ('attachments', 'attachments', false)
  on conflict (id) do nothing;
drop policy if exists attachments_read on storage.objects;
create policy attachments_read on storage.objects for select to authenticated
  using (bucket_id = 'attachments');
drop policy if exists attachments_write on storage.objects;
create policy attachments_write on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments');
drop policy if exists attachments_update on storage.objects;
create policy attachments_update on storage.objects for update to authenticated
  using (bucket_id = 'attachments') with check (bucket_id = 'attachments');
drop policy if exists attachments_delete on storage.objects;
create policy attachments_delete on storage.objects for delete to authenticated
  using (bucket_id = 'attachments');
