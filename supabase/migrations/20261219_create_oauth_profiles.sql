create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  source_name text;
  safe_name text;
  unique_name text;
begin
  source_name := coalesce(
    new.raw_user_meta_data ->> 'preferred_username',
    new.raw_user_meta_data ->> 'username',
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email, ''), '@', 1),
    'voter'
  );
  safe_name := regexp_replace(lower(source_name), '[^a-z0-9_]+', '_', 'g');
  safe_name := trim(both '_' from safe_name);
  if safe_name = '' then
    safe_name := 'voter';
  end if;
  unique_name := left(safe_name, 32) || '_' || replace(left(new.id::text, 8), '-', '');

  insert into public.profiles (
    id,
    username,
    full_name,
    county,
    role,
    show_real_name,
    points
  )
  values (
    new.id,
    unique_name,
    nullif(
      coalesce(
        new.raw_user_meta_data ->> 'full_name',
        new.raw_user_meta_data ->> 'name'
      ),
      ''
    ),
    null,
    'Visitor',
    false,
    0
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_create_profile on auth.users;
create trigger on_auth_user_created_create_profile
after insert on auth.users
for each row
execute function public.create_profile_for_new_user();

insert into public.profiles (
  id,
  username,
  full_name,
  county,
  role,
  show_real_name,
  points
)
select
  users.id,
  left(
    coalesce(
      nullif(regexp_replace(lower(coalesce(
        users.raw_user_meta_data ->> 'preferred_username',
        users.raw_user_meta_data ->> 'username',
        users.raw_user_meta_data ->> 'full_name',
        users.raw_user_meta_data ->> 'name',
        split_part(coalesce(users.email, ''), '@', 1),
        'voter'
      )), '[^a-z0-9_]+', '_', 'g'), ''),
      'voter'
    ),
    32
  ) || '_' || replace(left(users.id::text, 8), '-', ''),
  nullif(coalesce(
    users.raw_user_meta_data ->> 'full_name',
    users.raw_user_meta_data ->> 'name'
  ), ''),
  null,
  'Visitor',
  false,
  0
from auth.users as users
left join public.profiles as profiles on profiles.id = users.id
where profiles.id is null
on conflict (id) do nothing;
