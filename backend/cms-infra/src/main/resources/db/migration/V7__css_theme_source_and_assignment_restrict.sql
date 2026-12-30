-- CSS 테마 출처(source)와 할당 FK 강화.
--
-- 1) source: SAMPLE(내장 샘플) / UPLOAD(파일 업로드) / MANUAL(직접 편집).
--    생성 시 확정되고 수정으로 바꿀 수 없다(서비스가 보장).
--    기존 행은 기본 MANUAL이며, 시드로 넣은 샘플 5종만 SAMPLE로 백필한다.
--    시드는 created_by가 NULL이고, 사용자가 만든 테마는 이름이 샘플과
--    같아도 created_by가 있어 SAMPLE로 바뀌지 않는다.
ALTER TABLE cms_css_theme
    ADD COLUMN IF NOT EXISTS source VARCHAR(16) NOT NULL DEFAULT 'MANUAL';

UPDATE cms_css_theme
SET source = 'SAMPLE'
WHERE created_by IS NULL
  AND name IN ('기본', '딥 네이비 기업형', '웜 페이퍼 매거진형',
               '모노크롬 미니멀형', '하이 콘트라스트 접근성형');

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'chk_css_theme_source'
                     AND conrelid = 'cms_css_theme'::regclass) THEN
        ALTER TABLE cms_css_theme
            ADD CONSTRAINT chk_css_theme_source
            CHECK (source IN ('SAMPLE', 'UPLOAD', 'MANUAL'));
    END IF;
END $$;

COMMENT ON COLUMN cms_css_theme.source IS
    '테마 출처. SAMPLE 내장 샘플, UPLOAD 파일 업로드, MANUAL 직접 편집. 생성 시 확정되며 수정 불가';
COMMENT ON COLUMN cms_css_theme.version IS
    '테마 버전. 이름·설명만 바꿔도 모든 수정·롤백에서 1씩 오른다(동시 수정 검사의 기준)';

-- 2) 할당 FK: ON DELETE CASCADE를 RESTRICT로 바꾼다.
--    적용 중인 테마를 지우면 할당이 조용히 함께 사라지는 대신 DB가
--    삭제를 막아, 서비스가 "적용 중이라 삭제 불가"로 알릴 수 있다.
DO $$
DECLARE
    fk_name TEXT;
BEGIN
    SELECT con.conname INTO fk_name
    FROM pg_constraint con
    JOIN pg_attribute att
      ON att.attrelid = con.conrelid AND att.attnum = ANY (con.conkey)
    WHERE con.conrelid = 'cms_css_theme_assignment'::regclass
      AND con.contype = 'f'
      AND att.attname = 'theme_id'
    LIMIT 1;

    IF fk_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE cms_css_theme_assignment DROP CONSTRAINT %I', fk_name);
    END IF;

    ALTER TABLE cms_css_theme_assignment
        ADD CONSTRAINT fk_css_theme_assignment_theme
        FOREIGN KEY (theme_id) REFERENCES cms_css_theme(id) ON DELETE RESTRICT;
END $$;

COMMENT ON COLUMN cms_css_theme_assignment.theme_id IS
    '적용할 CSS 테마 ID(cms_css_theme.id). 적용 중 테마 삭제는 RESTRICT로 막힌다';
