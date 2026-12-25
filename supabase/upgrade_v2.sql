-- Chạy 1 lần trong SQL Editor, SAU schema.sql (không xóa dữ liệu)
alter table rooms add column if not exists images text[] not null default '{}';
alter table room_types add column if not exists images text[] not null default '{}';
alter table services add column if not exists images text[] not null default '{}';
alter table tasks add column if not exists images text[] not null default '{}';
alter table room_cleaning add column if not exists images text[] not null default '{}';
alter table profiles add column if not exists avatar text[] not null default '{}',
  add column if not exists phone text, add column if not exists address text;

-- Ảnh đầu tiên làm ảnh đại diện (trang khách đang đọc image_url)
create or replace function sync_cover() returns trigger language plpgsql as
$$ begin new.image_url := new.images[1]; return new; end $$;
create trigger trg_cover before insert or update of images on rooms for each row execute function sync_cover();
create trigger trg_cover before insert or update of images on room_types for each row execute function sync_cover();
create trigger trg_cover before insert or update of images on services for each row execute function sync_cover();

-- Cho nhân viên đính kèm ảnh hoàn thành công việc
drop trigger trg_tasks_restrict on tasks;
create trigger trg_tasks_restrict before update on tasks for each row
  execute function restrict_update_columns('owner', 'status,completed_at,images');
drop trigger trg_cleaning_restrict on room_cleaning;
create trigger trg_cleaning_restrict before update on room_cleaning for each row
  execute function restrict_update_columns('owner,receptionist', 'status,notes,completed_at,images');

create table announcements (id uuid primary key default gen_random_uuid(), title text not null,
  content text, images text[] not null default '{}', created_at timestamptz not null default now());
create table expenses (id uuid primary key default gen_random_uuid(), spent_on date not null default current_date,
  category text not null, amount numeric(12,0) not null check (amount > 0), note text,
  images text[] not null default '{}', created_at timestamptz not null default now());
alter table announcements enable row level security;
alter table expenses enable row level security;
create policy ann_read on announcements for select to authenticated using (app_role() is not null);
create policy ann_owner on announcements for all to authenticated using (has_role('owner')) with check (has_role('owner'));
create policy exp_owner on expenses for all to authenticated using (has_role('owner')) with check (has_role('owner'));

-- Mỗi người tự sửa hồ sơ của mình (không đụng được vai trò)
create or replace function update_my_profile(p_full_name text, p_phone text, p_address text, p_avatar text[])
returns void language sql security definer set search_path = public as
$$ update profiles set full_name = p_full_name, phone = p_phone, address = p_address,
   avatar = coalesce(p_avatar, '{}') where id = auth.uid() and is_active $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.app_role() is not null
              and (storage.foldername(name))[1] = auth.uid()::text);
