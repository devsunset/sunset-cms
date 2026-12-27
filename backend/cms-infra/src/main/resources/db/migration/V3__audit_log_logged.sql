-- V3: 감사 로그 LOGGED 전환 (기존 DB용)
--
-- 배경: 구 00-init.sql은 cms_audit_log와 cms_export_download_log를 UNLOGGED로 만들었다.
-- UNLOGGED는 WAL에 기록되지 않아 비정상 종료 시 유실되고 물리 복제(스탠바이)에서도
-- 제외되므로, 금융 콘텐츠 플랫폼의 감사 기록으로는 부적합하다. V1 베이스라인은 이미
-- LOGGED로 만들므로, 이 마이그레이션은 베이스라인 이전에 수동 init을 적용한 기존 DB에서만
-- 실질 동작을 하고 신규 DB에서는 no-op이다(멱등).
--
-- 파티션 주의: ALTER TABLE ... SET LOGGED는 파티션 테이블(부모)에 직접 적용할 수 없는
-- PostgreSQL 버전이 있어, 리프 파티션(월별·DEFAULT)을 개별 전환한다. 부모 전환은
-- 지원하는 버전에서만 best-effort로 시도하고 실패해도 리프 전환으로 충분하다.
-- 단, 부모가 UNLOGGED로 남은 기존 DB에서는 이후 CREATE TABLE ... PARTITION OF로 만드는
-- 새 파티션이 UNLOGGED로 생성될 수 있으므로, 파티션 추가 절차에서 SET LOGGED를 함께
-- 실행해야 한다(docs/operations/database-migration.md). 월별 파티션은 2035-12까지
-- 미리 만들어져 있어 당분간 추가가 필요 없다.
-- 시퀀스: SET LOGGED가 연결된 serial 시퀀스 persistence도 함께 바꾸지만, 부모 시퀀스처럼
-- 테이블 전환으로 닿지 않는 경우를 대비해 별도로 한 번 더 맞춘다.
-- 조회수 이벤트·집계(cms_content_hit_*)는 고빈도 적재라 UNLOGGED를 유지한다(전환 대상 아님).

DO $$
DECLARE
    r RECORD;
BEGIN
    -- 1) 파티션 부모(best-effort): 미지원 버전에서는 예외를 무시하고 리프 전환으로 진행한다.
    BEGIN
        EXECUTE 'ALTER TABLE cms_audit_log SET LOGGED';
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'cms_audit_log parent SET LOGGED skipped: %', SQLERRM;
    END;

    -- 2) 리프 파티션 + 비파티션 감사 테이블: 아직 UNLOGGED인 것만 전환한다.
    FOR r IN
        SELECT n.nspname AS schema_name, c.relname AS table_name
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relpersistence = 'u'
          AND c.relkind = 'r'
          AND (
              c.relname = 'cms_export_download_log'
              OR c.oid IN (
                  SELECT inhrelid FROM pg_inherits
                  WHERE inhparent = 'cms_audit_log'::regclass
              )
          )
    LOOP
        EXECUTE format('ALTER TABLE %I.%I SET LOGGED', r.schema_name, r.table_name);
    END LOOP;

    -- 3) 연결 시퀀스(serial): 아직 UNLOGGED인 것만 전환한다.
    FOR r IN
        SELECT n.nspname AS schema_name, s.relname AS sequence_name
        FROM pg_class s
        JOIN pg_namespace n ON n.oid = s.relnamespace
        WHERE s.relkind = 'S'
          AND s.relpersistence = 'u'
          AND EXISTS (
              SELECT 1
              FROM pg_depend d
              JOIN pg_class t ON t.oid = d.refobjid
              WHERE d.objid = s.oid
                AND d.deptype IN ('a', 'i')
                AND (
                    t.relname IN ('cms_audit_log', 'cms_export_download_log')
                    OR t.oid IN (
                        SELECT inhrelid FROM pg_inherits
                        WHERE inhparent = 'cms_audit_log'::regclass
                    )
                )
          )
    LOOP
        EXECUTE format('ALTER SEQUENCE %I.%I SET LOGGED', r.schema_name, r.sequence_name);
    END LOOP;
END
$$;

COMMENT ON TABLE cms_audit_log IS '관리자 API/화면 작업 감사 로그(LOGGED). 요청/응답/오류/추적ID/소요시간 저장';
COMMENT ON TABLE cms_export_download_log IS '관리 목록 내보내기(XLSX/CSV) 이력 및 다운로드 사유(LOGGED)';
