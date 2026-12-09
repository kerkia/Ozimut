-- Course setting, a module of its own (owner, 2026-12-09): the Tracer leaves Orga — course setting starts before an event
-- exists, and its courses are secret, even from most organisers. It is shown as Orga and Carto are, only to the accounts that
-- use it (functions/_lib/modules.js). Its name for now « Compoz » (site/assets/js/i18n.js SETTER_NAME); the column keeps the
-- code's word.
--   tracer   1 shown, 0 not; -1 not looked at yet: the account's existing course settings (R2 tracer-meta/, as owner or in
--            the team) decide once (_lib/modules.js autoShow). Before this migration, the module shows to those with Orga.
ALTER TABLE users ADD COLUMN tracer INTEGER NOT NULL DEFAULT -1;
