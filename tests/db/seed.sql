insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000001','mentor@example.invalid'),
 ('00000000-0000-4000-8000-000000000002','student@example.invalid'),
 ('00000000-0000-4000-8000-000000000003','other@example.invalid');
insert into public.mentors(user_id,slug,languages) values ('00000000-0000-4000-8000-000000000001','fixture','{Hindi}');
