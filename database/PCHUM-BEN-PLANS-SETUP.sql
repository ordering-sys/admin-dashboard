-- Apply in the Supabase SQL editor (as postgres) AFTER PLAN-PERKS-SETUP.sql.
--
-- Unlocks the Pchum Ben seasonal template (perk 'template:pchum_ben') on the Standard and
-- Pro plans only. Starter and every other plan are left unchanged.
--
-- Changes: adds one name to platform_plans.perks on at most two rows. No table, column,
-- function or trigger is created or changed. Safe to run more than once (it never adds the
-- name twice). Undo later by unticking "Pchum Ben" on the plan in /platform/plans.
begin;

update public.platform_plans
set perks = array(select distinct value from unnest(perks || array['template:pchum_ben']) as value order by 1)
where name in ('Standard', 'Pro')
  and offering_type = 'system'
  and not ('template:pchum_ben' = any(perks));

-- Shows which plans have Pchum Ben now (expect Standard and Pro).
select name, status, 'template:pchum_ben' = any(perks) as has_pchum_ben
from public.platform_plans
where offering_type = 'system'
order by name;

commit;
