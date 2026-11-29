-- Доступ к игре «только по ссылке» (access = 'link'): в каталоге магазина её нет ни у кого (даже у админов),
-- а R-ссылка t.me/<бот>?startapp=<игра>R запускает её сразу. Выполнить один раз в Supabase → SQL Editor, ДО деплоя.
alter table public.games drop constraint if exists games_access_check;
alter table public.games add constraint games_access_check check (access in ('public','staff','off','link'));
