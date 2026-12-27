-- V4: GEO 핵심 기능 (5단계)
--
-- 범위: GEO 점수 이력, AI 인용 질의 세트·인용 기록, AI 글쓰기 생성 이력,
--       GEO 권한(GEO_SCORE/GEO_CITATION/GEO_AI) 시드와 메뉴 매트릭스 정합.
-- 실행 주체: author(Flyway migrate). publish는 validate 전용, worker는 미실행
--            (docs/operations/database-migration.md 규칙 유지).
-- 멱등성: 테이블은 IF NOT EXISTS, 시드는 ON CONFLICT DO NOTHING / NOT EXISTS로
--         재실행해도 중복되지 않는다. 단, Flyway는 버전당 1회만 실행한다.
--
-- 권한·메뉴 정합 주의: RBAC 매트릭스 저장 시 cms_role_permission은
-- cms_role_menu_access/action 기준으로 재구성된다(RbacPermissionService
-- .syncRolePermissionsFromMenuMatrix). 메뉴 행이 없는 리소스 권한은 그때
-- 삭제되므로, GEO 리소스 3종에 메뉴 행을 함께 만들고 접근/액션 시드를
-- cms_role_permission과 동일 의미로 채운다. 프론트 화면 경로가 확정되기
-- 전까지 sidebar_visible=FALSE로 두어 사이드바에 깨진 링크를 노출하지
-- 않는다(권한 매트릭스 목록에는 항상 표시됨). 화면 연결 시 href와
-- sidebar_visible만 UPDATE하면 된다.

-- ---------------------------------------------------------------------------
-- 1. GEO 점수 평가 이력
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cms_geo_score_history (
    id BIGSERIAL PRIMARY KEY,
    content_id BIGINT NOT NULL REFERENCES cms_content(id) ON DELETE CASCADE,
    total_score INT NOT NULL,
    max_score INT NOT NULL,
    grade VARCHAR(2) NOT NULL,
    items JSONB NOT NULL DEFAULT '{}',
    evaluated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_geo_score_history_range CHECK (
        total_score >= 0 AND max_score > 0 AND total_score <= max_score
    )
);
COMMENT ON TABLE cms_geo_score_history IS 'GEO 점수 평가 이력. POST /api/admin/geo/contents/{id}/score/evaluate 시 적재';
COMMENT ON COLUMN cms_geo_score_history.items IS '항목별 채점 결과. {"items":[{key,label,score,maxScore,evidence,guidance}]} 객체 형태';
COMMENT ON COLUMN cms_geo_score_history.grade IS '등급 A/B/C/D/F (85/70/55/40 기준)';
CREATE INDEX IF NOT EXISTS idx_geo_score_history_content
    ON cms_geo_score_history(content_id, evaluated_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_geo_score_history_evaluated
    ON cms_geo_score_history(evaluated_at DESC, id DESC);

-- ---------------------------------------------------------------------------
-- 2. AI 인용 추적: 질의 세트 + 인용 기록
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cms_geo_citation_query (
    id BIGSERIAL PRIMARY KEY,
    engine VARCHAR(20) NOT NULL,
    query_text TEXT NOT NULL,
    content_id BIGINT REFERENCES cms_content(id) ON DELETE SET NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    updated_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_geo_citation_query_engine CHECK (
        engine IN ('CHATGPT', 'PERPLEXITY', 'GEMINI', 'CLAUDE', 'OTHER')
    )
);
COMMENT ON TABLE cms_geo_citation_query IS 'AI 인용 추적 질의 세트. worker 주기 잡이 active 질의를 순회한다';
COMMENT ON COLUMN cms_geo_citation_query.engine IS 'CHATGPT/PERPLEXITY/GEMINI/CLAUDE/OTHER';
COMMENT ON COLUMN cms_geo_citation_query.content_id IS '인용 여부를 확인할 대상 콘텐츠(선택)';
CREATE INDEX IF NOT EXISTS idx_geo_citation_query_active
    ON cms_geo_citation_query(active, engine);
CREATE INDEX IF NOT EXISTS idx_geo_citation_query_content
    ON cms_geo_citation_query(content_id);

CREATE TABLE IF NOT EXISTS cms_geo_citation_record (
    id BIGSERIAL PRIMARY KEY,
    query_id BIGINT REFERENCES cms_geo_citation_query(id) ON DELETE SET NULL,
    engine VARCHAR(20) NOT NULL,
    query_text TEXT NOT NULL,
    content_id BIGINT REFERENCES cms_content(id) ON DELETE SET NULL,
    cited BOOLEAN NOT NULL,
    cited_url TEXT,
    checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    note TEXT,
    source VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
    created_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_geo_citation_record_engine CHECK (
        engine IN ('CHATGPT', 'PERPLEXITY', 'GEMINI', 'CLAUDE', 'OTHER')
    ),
    CONSTRAINT ck_geo_citation_record_source CHECK (
        source IN ('MANUAL', 'CSV_IMPORT', 'PROVIDER')
    )
);
COMMENT ON TABLE cms_geo_citation_record IS 'AI 엔진 인용 확인 기록. 수동 입력/CSV 가져오기/제공자 연동 결과만 적재(가짜 데이터 금지)';
COMMENT ON COLUMN cms_geo_citation_record.source IS 'MANUAL(화면 입력)/CSV_IMPORT(CSV 가져오기)/PROVIDER(엔진 API 연동)';
COMMENT ON COLUMN cms_geo_citation_record.checked_at IS '인용 확인 시각';
CREATE INDEX IF NOT EXISTS idx_geo_citation_record_checked
    ON cms_geo_citation_record(checked_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_geo_citation_record_engine_checked
    ON cms_geo_citation_record(engine, checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_geo_citation_record_content
    ON cms_geo_citation_record(content_id, checked_at DESC);

-- ---------------------------------------------------------------------------
-- 3. AI 글쓰기 보조 생성 이력 (승인 전 콘텐츠 반영 금지, 비용 한도 집계 원천)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cms_geo_ai_generation (
    id BIGSERIAL PRIMARY KEY,
    content_id BIGINT REFERENCES cms_content(id) ON DELETE SET NULL,
    task VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING_APPROVAL',
    prompt TEXT,
    source_text TEXT,
    output TEXT,
    provider VARCHAR(50),
    model VARCHAR(100),
    tokens_used INT NOT NULL DEFAULT 0,
    requested_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    approved_by VARCHAR(50) REFERENCES cms_user(userid) ON UPDATE CASCADE,
    approved_at TIMESTAMPTZ,
    applied_to VARCHAR(30),
    applied_field VARCHAR(100),
    error_code VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_geo_ai_generation_task CHECK (
        task IN ('DRAFT', 'SUMMARY', 'TITLE', 'FAQ')
    ),
    CONSTRAINT ck_geo_ai_generation_status CHECK (
        status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'FAILED')
    ),
    CONSTRAINT ck_geo_ai_generation_tokens CHECK (tokens_used >= 0)
);
COMMENT ON TABLE cms_geo_ai_generation IS 'AI 글쓰기 생성 이력. PENDING_APPROVAL 승인 전에는 콘텐츠에 반영하지 않는다';
COMMENT ON COLUMN cms_geo_ai_generation.applied_to IS '승인 반영 위치(REVISION/MASTER/NONE)';
COMMENT ON COLUMN cms_geo_ai_generation.applied_field IS '승인 반영 메타데이터 경로(예: page.geo.aiSummary)';
COMMENT ON COLUMN cms_geo_ai_generation.tokens_used IS '제공자 usage.total_tokens(미제공 시 추정값). 월 한도 집계 기준';
CREATE INDEX IF NOT EXISTS idx_geo_ai_generation_content
    ON cms_geo_ai_generation(content_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_geo_ai_generation_created
    ON cms_geo_ai_generation(created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_geo_ai_generation_status
    ON cms_geo_ai_generation(status, created_at DESC);

-- ---------------------------------------------------------------------------
-- 4. GEO 권한 시드 (역할별 최소 권한 원칙)
--    SUPER_ADMIN 전권 / EDITOR 운영 전권 / REVIEWER 조회+AI 승인(검수) /
--    AUTHOR 점수·인용 등록·AI 생성 / VIEWER 조회만
-- ---------------------------------------------------------------------------
INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id, v.resource_code, v.action
FROM cms_role r
    CROSS JOIN (
        VALUES ('GEO_SCORE', 'READ'),
            ('GEO_SCORE', 'UPDATE'),
            ('GEO_CITATION', 'READ'),
            ('GEO_CITATION', 'CREATE'),
            ('GEO_CITATION', 'UPDATE'),
            ('GEO_CITATION', 'DELETE'),
            ('GEO_AI', 'READ'),
            ('GEO_AI', 'CREATE'),
            ('GEO_AI', 'UPDATE')
    ) AS v(resource_code, action)
WHERE r.role_id IN ('SUPER_ADMIN', 'EDITOR')
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id, v.resource_code, v.action
FROM cms_role r
    CROSS JOIN (
        VALUES ('GEO_SCORE', 'READ'),
            ('GEO_CITATION', 'READ'),
            ('GEO_AI', 'READ'),
            ('GEO_AI', 'UPDATE')
    ) AS v(resource_code, action)
WHERE r.role_id = 'REVIEWER'
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id, v.resource_code, v.action
FROM cms_role r
    CROSS JOIN (
        VALUES ('GEO_SCORE', 'READ'),
            ('GEO_SCORE', 'UPDATE'),
            ('GEO_CITATION', 'READ'),
            ('GEO_CITATION', 'CREATE'),
            ('GEO_AI', 'READ'),
            ('GEO_AI', 'CREATE')
    ) AS v(resource_code, action)
WHERE r.role_id = 'AUTHOR'
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

INSERT INTO cms_role_permission (role_id, resource_code, action)
SELECT r.role_id, v.resource_code, v.action
FROM cms_role r
    CROSS JOIN (
        VALUES ('GEO_SCORE', 'READ'),
            ('GEO_CITATION', 'READ')
    ) AS v(resource_code, action)
WHERE r.role_id = 'VIEWER'
ON CONFLICT (role_id, resource_code, action) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 5. GEO 메뉴 행 + 역할×메뉴 접근/액션 시드 (매트릭스 재구성 시 권한 보존)
-- ---------------------------------------------------------------------------
INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5, 9, 'GEO 관리', '/admin/geo', 'geo',
    '콘텐츠별 GEO 점수와 JSON-LD, 배포 준비 상태를 확인합니다.',
    TRUE, TRUE, 'GEO_SCORE', 'READ', 'PREFIX', FALSE
WHERE NOT EXISTS (SELECT 1 FROM cms_menu WHERE href = '/admin/geo');

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5, 10, 'GEO 인용 추적', '/admin/geo?tab=citation', 'site-pages',
    'AI 엔진 질의 세트와 인용 기록, 인용률 대시보드를 관리합니다.',
    TRUE, FALSE, 'GEO_CITATION', 'READ', 'PREFIX', FALSE
WHERE NOT EXISTS (SELECT 1 FROM cms_menu WHERE href = '/admin/geo?tab=citation');

INSERT INTO cms_menu (
        group_label, group_sort_order, sort_order, label, href, icon_key,
        description, enabled, sidebar_visible, resource_code,
        required_action, match_mode, supports_excel_export
    )
SELECT '사이트 관리', 5, 11, 'GEO AI 글쓰기', '/admin/geo?tab=ai', 'site-pages',
    'AI 초안·요약·제목·FAQ 생성과 승인, 사용 이력을 관리합니다.',
    TRUE, FALSE, 'GEO_AI', 'READ', 'PREFIX', FALSE
WHERE NOT EXISTS (SELECT 1 FROM cms_menu WHERE href = '/admin/geo?tab=ai');

-- 접근 허용: 메뉴 resource_code + required_action 권한 보유 시 TRUE (V1 규칙 동일)
INSERT INTO cms_role_menu_access (role_id, menu_id, allowed)
SELECT r.role_id,
    m.id,
    EXISTS (
        SELECT 1
        FROM cms_role_permission p
        WHERE p.role_id = r.role_id
            AND p.resource_code = m.resource_code
            AND p.action = m.required_action
    )
FROM cms_role r
    CROSS JOIN cms_menu m
WHERE m.resource_code IN ('GEO_SCORE', 'GEO_CITATION', 'GEO_AI')
ON CONFLICT (role_id, menu_id) DO NOTHING;

-- 세부 액션: cms_role_permission 존재 여부를 플래그로 복제 (V1 규칙 동일)
INSERT INTO cms_role_menu_action (
        role_id, menu_id, allow_read, allow_create, allow_update,
        allow_delete, allow_export
    )
SELECT r.role_id,
    m.id,
    EXISTS (SELECT 1 FROM cms_role_permission p
            WHERE p.role_id = r.role_id AND p.resource_code = m.resource_code AND p.action = 'READ'),
    EXISTS (SELECT 1 FROM cms_role_permission p
            WHERE p.role_id = r.role_id AND p.resource_code = m.resource_code AND p.action = 'CREATE'),
    EXISTS (SELECT 1 FROM cms_role_permission p
            WHERE p.role_id = r.role_id AND p.resource_code = m.resource_code AND p.action = 'UPDATE'),
    EXISTS (SELECT 1 FROM cms_role_permission p
            WHERE p.role_id = r.role_id AND p.resource_code = m.resource_code AND p.action = 'DELETE'),
    EXISTS (SELECT 1 FROM cms_role_permission p
            WHERE p.role_id = r.role_id AND p.resource_code = m.resource_code AND p.action = 'EXPORT_EXCEL')
FROM cms_role r
    CROSS JOIN cms_menu m
WHERE m.resource_code IN ('GEO_SCORE', 'GEO_CITATION', 'GEO_AI')
ON CONFLICT (role_id, menu_id) DO NOTHING;
