-- V5: 알림 템플릿 코드 유일성 + 태그 병합 이력 FK 정합 (8단계 API 전수 검증 잔여 실패 수정)
--
-- 1) cms_notification_template.template_code는 주석상 '유일'이고 매퍼가
--    ON CONFLICT (template_code) 업서트를 쓰지만, V1에 유니크 제약이 없어
--    생성 요청이 항상 500("no unique or exclusion constraint matching the
--    ON CONFLICT specification")이었다. 중복 행을 정리한 뒤 유니크 인덱스를 건다.
--    삭제는 소프트 삭제(deleted_at)이므로 인덱스는 부분 인덱스가 아닌 전체
--    유니크로 두고, 업서트 시 deleted_at을 비워 되살리는 쪽(매퍼 수정)과 맞춘다.
-- 2) cms_tag_merge_history의 출발/대상 FK가 ON DELETE RESTRICT인데 병합은
--    출발 태그를 하드 삭제하므로 이력 삽입(또는 삭제)이 FK 위반으로 500이었다.
--    이력은 감사 스냅샷이므로 키워드를 함께 남기고, 태그가 삭제되면 ID만
--    NULL로 비우는 ON DELETE SET NULL로 바꾼다. 대상 태그를 나중에 삭제해도
--    이력이 삭제를 막지 않는다.

-- ---------------------------------------------------------------------------
-- 1. 알림 템플릿 코드 중복 정리 후 유니크 인덱스
--    남길 행: 삭제되지 않은 행 우선, 그다음 최근 수정·큰 id 순.
-- ---------------------------------------------------------------------------
DELETE FROM cms_notification_template t
USING (
    SELECT id,
           ROW_NUMBER() OVER (
               PARTITION BY template_code
               ORDER BY (deleted_at IS NOT NULL), updated_at DESC, id DESC
           ) AS rn
    FROM cms_notification_template
) dup
WHERE t.id = dup.id AND dup.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_notification_template_code
    ON cms_notification_template (template_code);
COMMENT ON INDEX uq_notification_template_code IS '템플릿 코드 유일성(ON CONFLICT 업서트 대상)';

-- ---------------------------------------------------------------------------
-- 2. 태그 병합 이력: 키워드 스냅샷 + ON DELETE SET NULL
-- ---------------------------------------------------------------------------
ALTER TABLE cms_tag_merge_history
    ADD COLUMN IF NOT EXISTS source_keyword VARCHAR(120),
    ADD COLUMN IF NOT EXISTS target_keyword VARCHAR(120);

UPDATE cms_tag_merge_history h
SET source_keyword = COALESCE(h.source_keyword, s.keyword),
    target_keyword = COALESCE(h.target_keyword, t.keyword)
FROM cms_tag s, cms_tag t
WHERE s.id = h.source_tag_id AND t.id = h.target_tag_id;

ALTER TABLE cms_tag_merge_history
    DROP CONSTRAINT IF EXISTS cms_tag_merge_history_source_tag_id_fkey,
    DROP CONSTRAINT IF EXISTS cms_tag_merge_history_target_tag_id_fkey,
    ALTER COLUMN source_tag_id DROP NOT NULL,
    ALTER COLUMN target_tag_id DROP NOT NULL,
    ADD CONSTRAINT cms_tag_merge_history_source_tag_id_fkey
        FOREIGN KEY (source_tag_id) REFERENCES cms_tag(id) ON DELETE SET NULL,
    ADD CONSTRAINT cms_tag_merge_history_target_tag_id_fkey
        FOREIGN KEY (target_tag_id) REFERENCES cms_tag(id) ON DELETE SET NULL;

COMMENT ON COLUMN cms_tag_merge_history.source_keyword IS '병합 당시 출발 태그 키워드 스냅샷(태그 삭제 후에도 감사 기록 유지)';
COMMENT ON COLUMN cms_tag_merge_history.target_keyword IS '병합 당시 대상 태그 키워드 스냅샷';
COMMENT ON COLUMN cms_tag_merge_history.source_tag_id IS '병합 출발 태그 ID(태그 삭제 시 NULL, 키워드 스냅샷으로 추적)';
COMMENT ON COLUMN cms_tag_merge_history.target_tag_id IS '병합 대상 태그 ID(태그 삭제 시 NULL, 키워드 스냅샷으로 추적)';
