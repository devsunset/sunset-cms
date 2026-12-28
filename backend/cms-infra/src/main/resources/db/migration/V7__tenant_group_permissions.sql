-- V7: 그룹(테넌트) 추가 권한
--
-- 배경: 권한은 역할(cms_user.role_id → cms_role_permission)에만 연결돼 있어
-- 그룹 단위로 권한을 줄 방법이 없었다. 그룹은 테넌트 격리(자산 저장소·소속)
-- 축이고 역할은 기능 권한 축이므로, 그룹 권한은 역할을 대체하지 않고
-- "소속 사용자에게 더해지는 추가 권한"으로 둔다.
-- 판정: @perm.has()가 역할 권한 OR 사용 중(enabled)인 소속 그룹의 이 테이블
-- 권한을 허용하고, RBAC 세션의 권한 키·메뉴에도 합쳐진다.
-- 설정 권한: GROUP_COMPANY UPDATE + RBAC_ADMIN UPDATE 동시 보유자만
-- (그룹 관리 권한만으로 자기 권한을 올리는 상승 경로 차단).
-- 그룹 삭제 시 FK CASCADE로 함께 정리된다.

CREATE TABLE cms_group_permission (
    group_id BIGINT NOT NULL REFERENCES cms_common_code_item(id) ON DELETE CASCADE,
    resource_code VARCHAR(64) NOT NULL,
    action VARCHAR(32) NOT NULL
        CHECK (action IN ('READ', 'CREATE', 'UPDATE', 'DELETE', 'EXPORT_EXCEL')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (group_id, resource_code, action)
);
COMMENT ON TABLE cms_group_permission IS '그룹(테넌트) 추가 권한. 소속 사용자는 역할 권한에 더해 이 권한을 갖는다(그룹 enabled일 때만)';
COMMENT ON COLUMN cms_group_permission.group_id IS '그룹(테넌트) ID — cms_common_code_item.id WHERE group_key=TENANT_GROUP';
COMMENT ON COLUMN cms_group_permission.resource_code IS '인가 리소스 코드(cms_role_permission과 동일 코드 체계)';
COMMENT ON COLUMN cms_group_permission.action IS '인가 액션(READ/CREATE/UPDATE/DELETE/EXPORT_EXCEL)';
CREATE INDEX idx_cms_group_permission_resource ON cms_group_permission(resource_code, action);
COMMENT ON INDEX idx_cms_group_permission_resource IS '리소스·액션 기준 그룹 권한 조회 최적화';
