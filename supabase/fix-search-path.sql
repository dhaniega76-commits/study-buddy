-- Perbaikan error "Database error creating new user":
-- fungsi trigger harus tahu schema `public`. Aman dijalankan berulang.
do $$
declare f text;
begin
  foreach f in array array['handle_new_user()','sync_slot()','is_admin()','reschedule_booking(uuid,uuid)',
                           'notify_booking()','refresh_rating()','count_session()'] loop
    begin
      execute 'alter function public.' || f || ' set search_path = public';
    exception when undefined_function then null;
    end;
  end loop;
end $$;
