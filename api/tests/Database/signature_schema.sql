-- Empreinte du schéma public : colonnes, contraintes, index, fonctions, triggers et droits des comptes sk_*.
-- Sert à prouver que la chaîne de migrations Doctrine (déploiement) donne exactement le schéma des fichiers SQL appliqués
-- par db-apply.sh (tests). Deux bases au même schéma donnent la même empreinte ; la moindre dérive la change.
SELECT md5(string_agg(x, E'\n' ORDER BY x)) AS empreinte, count(*) AS elements FROM (
    SELECT 'col ' || table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable || ' ' || coalesce(column_default, '')
      FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name <> 'doctrine_migration_versions'
    UNION ALL
    SELECT 'fn ' || p.proname || ' ' || md5(pg_get_functiondef(p.oid))
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
    UNION ALL
    SELECT 'trg ' || tgname || ' ' || tgrelid::regclass::text FROM pg_trigger WHERE NOT tgisinternal
    UNION ALL
    SELECT 'con ' || conname || ' ' || pg_get_constraintdef(oid) FROM pg_constraint
     WHERE connamespace = 'public'::regnamespace AND conrelid::regclass::text <> 'doctrine_migration_versions'
    UNION ALL
    SELECT 'idx ' || indexname || ' ' || indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename <> 'doctrine_migration_versions'
    UNION ALL
    SELECT 'droit ' || grantee || ' ' || table_name || ' ' || privilege_type
      FROM information_schema.role_table_grants
     WHERE table_schema = 'public' AND grantee LIKE 'sk\_%' AND table_name <> 'doctrine_migration_versions'
) t(x);
