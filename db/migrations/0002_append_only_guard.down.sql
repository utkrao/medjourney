-- 0002 append-only guard functions: down. Every trigger using them was dropped with its
-- table in the later down files.

drop function mj_ai_traces_append_only();
drop function mj_append_only();
