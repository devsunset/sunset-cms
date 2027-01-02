import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

/**
 * 화면 관점 QA(배치 D) 전용 목 Author API.
 *
 * 실제 Spring 백엔드 계약(ApiResponse 봉투, SESSION 쿠키, AUTH-* 코드,
 * RBAC 세션 메뉴/권한 키)을 그대로 흉내 내어, NextAuth 로그인·proxy 가드·
 * BFF 프록시·메뉴 렌더·폼 검증·장애 표시를 실제 브라우저에서 실행 검증한다.
 * 백엔드 자체의 계약 검증은 CI integration 잡(qa-e2e.sh/qa-api.sh)이 담당한다.
 *
 * 장애 주입 모드(POST /__qa/mode):
 *  - normal:     정상 응답
 *  - api500:     모든 /api/* 가 500 (백엔드 내부 오류/ES·Redis 장애 시 화면이 받는 형태)
 *  - session401: /api/admin/* 가 401 AUTH-001 (세션 만료/Redis 세션 소실), 로그인은 가능
 *  - hangup:     소켓 강제 종료 (Author API 프로세스 중단/연결 거부와 동일하게 fetch 실패)
 *  - slow:       2.5초 지연 후 정상 응답 (느린 백엔드)
 */

export const MOCK_AUTHOR_PORT = 18081;
export const MOCK_AUTHOR_URL = `http://127.0.0.1:${MOCK_AUTHOR_PORT}`;
export const QA_PASSWORD = 'QaPass!123';

type QaMode = 'normal' | 'api500' | 'session401' | 'hangup' | 'slow';

type QaUser = Readonly<{
  userId: string;
  displayName: string;
  role: string;
}>;

export const QA_USERS: Record<string, QaUser> = {
  'qa-super': { userId: 'qa-super', displayName: 'QA 최고관리자', role: 'SUPER_ADMIN' },
  'qa-editor': { userId: 'qa-editor', displayName: 'QA 편집자', role: 'EDITOR' },
  'qa-reviewer': { userId: 'qa-reviewer', displayName: 'QA 검토자', role: 'REVIEWER' },
  'qa-author': { userId: 'qa-author', displayName: 'QA 작성자', role: 'AUTHOR' },
  'qa-viewer': { userId: 'qa-viewer', displayName: 'QA 열람자', role: 'VIEWER' },
  // 표시명에 스크립트 주입 문자열을 넣은 계정 — 헤더/목록 렌더 시 실행되면 안 된다.
  'qa-xss': {
    userId: 'qa-xss',
    displayName: '<img src=x onerror="window.__qaXss=1">',
    role: 'VIEWER',
  },
  'qa-active': { userId: 'qa-active', displayName: 'QA 중복로그인', role: 'EDITOR' },
  // 권한 부여 메뉴에서 STATS를 회수한 VIEWER를 흉내 낸다(통계 메뉴·API 거부 검증).
  'qa-limited': { userId: 'qa-limited', displayName: 'QA 제한 열람자', role: 'VIEWER' },
};

/** V1+V9 시드 cms_role_permission 중 화면 검증에 필요한 부분집합 (역할별 실제 권한과 동일 방향) */
const ROLE_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: [],
  EDITOR: [
    'DASHBOARD:READ', 'CONTENT:READ', 'CONTENT:CREATE', 'CONTENT:UPDATE', 'CONTENT:DELETE',
    'CONTENT:EXPORT_EXCEL', 'INBOX:READ', 'ASSET:READ', 'ASSET:CREATE', 'ASSET_LIST:READ',
    'ASSET_TRASH:READ', 'ASSET_TRASH:UPDATE',
    'STATS:READ',
    'CONTENT_TEMPLATE:READ', 'CONTENT_TEMPLATE:CREATE', 'CONTENT_TEMPLATE:UPDATE', 'CONTENT_TEMPLATE:DELETE',
    'CONTENT_DEPLOY:READ', 'CONTENT_DEPLOY:UPDATE',
    'SITE_POST:READ', 'SITE_POST:CREATE', 'SITE_POST:UPDATE', 'SITE_POST:DELETE',
    'SITE_POPUP:READ', 'SITE_BANNER:READ', 'SITE_AUTHOR:READ',
    'TAXONOMY:READ', 'TAXONOMY:CREATE', 'TAXONOMY:UPDATE', 'TAXONOMY:DELETE',
    'INBOX_TEMPLATE:READ', 'INBOX_TEMPLATE:CREATE', 'INBOX_TEMPLATE:UPDATE', 'INBOX_TEMPLATE:DELETE',
  ],
  REVIEWER: [
    'DASHBOARD:READ', 'CONTENT:READ', 'CONTENT:UPDATE', 'CONTENT:EXPORT_EXCEL',
    'INBOX:READ', 'ASSET:READ', 'ASSET_LIST:READ', 'ASSET_TRASH:READ',
    'STATS:READ', 'CONTENT_TEMPLATE:READ', 'CONTENT_TEMPLATE:UPDATE',
    'SITE_POST:READ', 'SITE_POPUP:READ', 'SITE_BANNER:READ', 'SITE_AUTHOR:READ',
  ],
  AUTHOR: [
    'DASHBOARD:READ', 'CONTENT:READ', 'CONTENT:CREATE', 'CONTENT:UPDATE', 'CONTENT:DELETE',
    'CONTENT:EXPORT_EXCEL', 'INBOX:READ', 'ASSET:READ', 'ASSET:CREATE', 'ASSET_LIST:READ',
    'ASSET_TRASH:READ',
    'STATS:READ',
    'CONTENT_TEMPLATE:READ', 'CONTENT_TEMPLATE:CREATE', 'CONTENT_TEMPLATE:UPDATE', 'CONTENT_TEMPLATE:DELETE',
    'SITE_POST:READ', 'SITE_POST:CREATE', 'SITE_POST:UPDATE',
    'SITE_POPUP:READ', 'SITE_BANNER:READ', 'SITE_AUTHOR:READ',
    'TAXONOMY:READ', 'TAXONOMY:CREATE', 'TAXONOMY:UPDATE',
  ],
  VIEWER: [
    'DASHBOARD:READ', 'CONTENT:READ', 'CONTENT:EXPORT_EXCEL',
    'INBOX:READ', 'ASSET:READ', 'ASSET_LIST:READ',
    'STATS:READ', 'CONTENT_TEMPLATE:READ',
    'SITE_POST:READ', 'SITE_POPUP:READ', 'SITE_BANNER:READ', 'SITE_AUTHOR:READ',
  ],
};

type MenuSeed = Readonly<{
  groupLabel: string;
  groupSortOrder: number;
  sortOrder: number;
  label: string;
  href: string;
  iconKey: string;
  resourceCode: string;
  requiredAction: string;
  matchMode: string;
}>;

/** V1+V9 시드 cms_menu 중 대표 메뉴 (라벨/href/resource는 시드와 동일) */
const MENU_SEED: MenuSeed[] = [
  { groupLabel: '홈', groupSortOrder: 1, sortOrder: 1, label: '대시보드', href: '/admin', iconKey: 'home', resourceCode: 'DASHBOARD', requiredAction: 'READ', matchMode: 'EXACT' },
  { groupLabel: '통계/데이터', groupSortOrder: 2, sortOrder: 1, label: '콘텐츠 현황 통계', href: '/admin/stats/content', iconKey: 'stats-content', resourceCode: 'STATS', requiredAction: 'READ', matchMode: 'EXACT' },
  { groupLabel: '콘텐츠 관리', groupSortOrder: 3, sortOrder: 1, label: '콘텐츠 작성', href: '/admin/content/contents', iconKey: 'contents', resourceCode: 'CONTENT', requiredAction: 'READ', matchMode: 'PREFIX' },
  { groupLabel: '콘텐츠 관리', groupSortOrder: 3, sortOrder: 2, label: '콘텐츠 분류 관리', href: '/admin/content/taxonomy', iconKey: 'content-category', resourceCode: 'TAXONOMY', requiredAction: 'READ', matchMode: 'PREFIX' },
  { groupLabel: '콘텐츠 관리', groupSortOrder: 3, sortOrder: 4, label: '콘텐츠 발행·취소 관리', href: '/admin/content/deploy', iconKey: 'deploy', resourceCode: 'CONTENT_DEPLOY', requiredAction: 'READ', matchMode: 'EXACT' },
  { groupLabel: '콘텐츠 관리', groupSortOrder: 3, sortOrder: 6, label: '콘텐츠 템플릿 관리', href: '/admin/content/types', iconKey: 'content-type', resourceCode: 'CONTENT_TEMPLATE', requiredAction: 'READ', matchMode: 'PREFIX' },
  { groupLabel: '사이트 관리', groupSortOrder: 5, sortOrder: 1, label: '게시물 관리', href: '/admin/site/posts', iconKey: 'site-posts', resourceCode: 'SITE_POST', requiredAction: 'READ', matchMode: 'EXACT' },
  { groupLabel: '자산 관리', groupSortOrder: 4, sortOrder: 1, label: '자산 조회', href: '/admin/assets/list', iconKey: 'asset-list', resourceCode: 'ASSET_LIST', requiredAction: 'READ', matchMode: 'PREFIX' },
  { groupLabel: '자산 관리', groupSortOrder: 4, sortOrder: 2, label: '삭제 관리', href: '/admin/assets/trash', iconKey: 'asset-trash', resourceCode: 'ASSET_TRASH', requiredAction: 'READ', matchMode: 'PREFIX' },
  { groupLabel: '시스템 관리', groupSortOrder: 6, sortOrder: 1, label: '사용자 관리', href: '/admin/system/users', iconKey: 'users', resourceCode: 'USER_ADMIN', requiredAction: 'READ', matchMode: 'PREFIX' },
  { groupLabel: '시스템 관리', groupSortOrder: 6, sortOrder: 2, label: '계정 신청 관리', href: '/admin/system/requests', iconKey: 'inbox', resourceCode: 'ACCOUNT_REQUEST', requiredAction: 'READ', matchMode: 'PREFIX' },
  { groupLabel: '시스템 관리', groupSortOrder: 6, sortOrder: 3, label: '권한 관리', href: '/admin/system/rbac/menus', iconKey: 'rbac', resourceCode: 'RBAC_ADMIN', requiredAction: 'READ', matchMode: 'PREFIX' },
];

/** 계정별 권한 회수 흉내: qa-limited는 STATS:READ가 회수된 VIEWER다. */
const USER_PERMISSION_REMOVALS: Record<string, string[]> = {
  'qa-limited': ['STATS:READ'],
};

function permissionKeysForUser(user: QaUser): string[] {
  // eslint-disable-next-line security/detect-object-injection -- QA 목의 고정 역할 맵 조회
  const base = ROLE_PERMISSIONS[user.role] ?? [];
  // eslint-disable-next-line security/detect-object-injection -- QA 목의 고정 계정 맵 조회
  const removed = new Set(USER_PERMISSION_REMOVALS[user.userId] ?? []);
  return base.filter((k) => !removed.has(k));
}

function menusForUser(user: QaUser): MenuSeed[] {
  if (user.role === 'SUPER_ADMIN') return MENU_SEED;
  const keys = new Set(permissionKeysForUser(user));
  return MENU_SEED.filter((m) => keys.has(`${m.resourceCode}:${m.requiredAction}`));
}

function canAccess(user: QaUser, resource: string, action: string): boolean {
  if (user.role === 'SUPER_ADMIN') return true;
  return permissionKeysForUser(user).includes(`${resource}:${action}`);
}

let mode: QaMode = 'normal';
type RequestLog = { method: string; path: string; body: string };
let requestLog: RequestLog[] = [];

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const text = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(text);
}

function ok(res: ServerResponse, data: unknown, status = 200): void {
  sendJson(res, status, {
    success: true,
    code: 'SUCCESS',
    message: '요청이 성공했습니다.',
    data,
    timestamp: new Date().toISOString(),
  });
}

function fail(res: ServerResponse, status: number, code: string, message: string): void {
  sendJson(res, status, {
    success: false,
    code,
    message,
    data: null,
    timestamp: new Date().toISOString(),
  });
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', () => resolve(''));
  });
}

function sessionUser(req: IncomingMessage): QaUser | null {
  const cookie = req.headers.cookie ?? '';
  const match = /(?:^|;\s*)SESSION=qa-([a-z0-9-]+)/.exec(cookie);
  if (!match) return null;
  return QA_USERS[match[1]] ?? null;
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', MOCK_AUTHOR_URL);
  const path = url.pathname;
  const method = req.method ?? 'GET';
  const rawBody = method === 'GET' || method === 'HEAD' ? '' : await readBody(req);

  // --- QA 제어 채널 (장애 주입/로그 조회) ---
  if (path === '/__qa/mode' && method === 'POST') {
    try {
      const parsed = JSON.parse(rawBody) as { mode?: string };
      if (['normal', 'api500', 'session401', 'hangup', 'slow'].includes(parsed.mode ?? '')) {
        mode = parsed.mode as QaMode;
      }
    } catch {
      // ignore
    }
    sendJson(res, 200, { mode });
    return;
  }
  if (path === '/__qa/reset' && method === 'POST') {
    mode = 'normal';
    requestLog = [];
    sendJson(res, 200, { ok: true });
    return;
  }
  if (path === '/__qa/requests' && method === 'GET') {
    sendJson(res, 200, { requests: requestLog });
    return;
  }
  if (path === '/__qa/health') {
    sendJson(res, 200, { ok: true, mode });
    return;
  }

  requestLog.push({ method, path, body: rawBody.slice(0, 4000) });
  if (requestLog.length > 500) requestLog = requestLog.slice(-500);

  // --- 장애 주입 ---
  if (mode === 'hangup') {
    req.socket.destroy();
    return;
  }
  if (mode === 'slow') {
    await new Promise((r) => setTimeout(r, 2500));
  }
  if (mode === 'api500' && path.startsWith('/api/')) {
    fail(res, 500, 'QA-INJECTED-500', 'QA 장애 주입: 백엔드 내부 오류');
    return;
  }
  if (mode === 'session401' && path.startsWith('/api/admin/')) {
    fail(res, 401, 'AUTH-001', '인증이 필요합니다.');
    return;
  }

  // --- 로그인 / 로그인 충돌 프로브 (실제 AuthController와 동일 계약) ---
  if ((path === '/api/auth/login' || path === '/api/auth/login/probe') && method === 'POST') {
    const isProbe = path.endsWith('/probe');
    let body: { userId?: unknown; password?: unknown; force?: unknown } = {};
    try {
      body = JSON.parse(rawBody) as typeof body;
    } catch {
      fail(res, 400, 'VALIDATION', '요청 본문이 올바르지 않습니다.');
      return;
    }
    if (typeof body.userId !== 'string' || typeof body.password !== 'string') {
      fail(res, 400, 'VALIDATION', '입력 형식이 올바르지 않습니다.');
      return;
    }
    if (body.password.length > 200) {
      fail(res, 400, 'VALIDATION', '비밀번호가 너무 깁니다.');
      return;
    }
    if (body.userId === 'qa-locked') {
      fail(res, 401, 'ACCOUNT_LOCKED', '비밀번호 오류 횟수 초과로 계정이 잠겼습니다. 관리자에게 문의하세요.');
      return;
    }
    const user = QA_USERS[body.userId];
    if (user && body.password === QA_PASSWORD) {
      if (body.userId === 'qa-active' && (isProbe || body.force !== true)) {
        fail(res, 409, 'SESSION_ALREADY_ACTIVE', '이미 로그인된 세션이 있습니다.');
        return;
      }
      if (isProbe) {
        ok(res, null);
        return;
      }
      res.setHeader('Set-Cookie', `SESSION=qa-${user.userId}; Path=/; HttpOnly; SameSite=Lax`);
      ok(res, {
        userId: user.userId,
        displayName: user.displayName,
        role: user.role,
        mustChangePassword: false,
      });
      return;
    }
    fail(res, 401, 'AUTH-002', '잘못된 인증 정보입니다.');
    return;
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    ok(res, null);
    return;
  }

  // --- 공개 계정 신청 메타/제출 ---
  if (path === '/api/public/account-requests/meta/roles') {
    ok(res, [
      { id: 'EDITOR', name: '편집자', label: '편집자' },
      { id: 'VIEWER', name: '열람자', label: '열람자' },
    ]);
    return;
  }
  if (path === '/api/public/account-requests/meta/departments') {
    ok(res, [{ id: 1, name: 'QA 부서' }]);
    return;
  }
  if (path === '/api/public/account-requests/meta/tenant-groups') {
    ok(res, [{ id: 1, name: 'QA 그룹', code: 'ALPHA' }]);
    return;
  }
  if (path === '/api/public/account-requests' && method === 'POST') {
    let body: Record<string, unknown> = {};
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      fail(res, 400, 'VALIDATION', '요청 본문이 올바르지 않습니다.');
      return;
    }
    if (typeof body.requestedUserid === 'string' && body.requestedUserid.length > 50) {
      fail(res, 400, 'VALIDATION', '사용자ID는 50자 이하여야 합니다.');
      return;
    }
    ok(res, { id: 1 }, 201);
    return;
  }

  // --- 이하 인증 필요 ---
  const user = sessionUser(req);
  if (path.startsWith('/api/admin/') || path.startsWith('/api/content/') || path.startsWith('/api/assets')) {
    if (!user) {
      fail(res, 401, 'AUTH-001', '인증이 필요합니다.');
      return;
    }
  } else {
    fail(res, 404, 'NOT_FOUND', '찾을 수 없습니다.');
    return;
  }

  if (path === '/api/admin/system/rbac/session') {
    ok(res, {
      menus: menusForUser(user).map((m, i) => ({
        id: i + 1,
        ...m,
        description: '',
        enabled: true,
        sidebarVisible: true,
        supportsExcelExport: false,
      })),
      permissionKeys: permissionKeysForUser(user),
      superAdmin: user.role === 'SUPER_ADMIN',
    });
    return;
  }

  if (path === '/api/admin/notifications/unread-count') {
    ok(res, 0);
    return;
  }

  if (path === '/api/admin/dashboard/overview') {
    const daily = (base: number) =>
      Array.from({ length: 7 }, (_, i) => ({
        statDate: `2026-12-${27 + i > 31 ? '31' : 27 + i}`,
        count: base + i,
      }));
    ok(res, {
      assetsOverview: {
        totalAssets: 128,
        facets: {
          approvalStatus: [{ value: 'APPROVED', label: '승인', count: 120 }],
          fileType: [
            { value: 'IMAGES', label: '이미지', count: 86 },
            { value: 'DOCUMENTS', label: '문서', count: 42 },
          ],
          mimeTypeTopN: [{ value: 'image/png', label: 'PNG', count: 54 }],
          uploadedDateRangeBuckets: [],
          fileExtensionTopN: [{ value: 'png', label: 'png', count: 54 }],
        },
      },
      contentOverview: {
        totalContents: 96,
        pendingApprovals: 3,
        serviceStatusCounts: { UNPUBLISHED: 12, PUBLISHED: 80, ARCHIVED: 4 },
        workflowStatusCounts: { DRAFT: 5, EDITING_IN_PROGRESS: 7, APPLIED: 84 },
      },
      usersBreakdown: {
        totalUsers: 24,
        byAccountStatus: [{ key: 'ACTIVE', label: '활성', value: 24 }],
        byRoleName: [
          { key: 'SUPER_ADMIN', label: '최고 관리자', value: 2 },
          { key: 'EDITOR', label: '편집자', value: 10 },
          { key: 'AUTHOR', label: '작성자', value: 12 },
        ],
      },
      deployQueueSummary: {
        total: 3,
        countByStatus: { PENDING: 3 },
        slaOverdueCount: 0,
        slaDueSoonCount: 1,
      },
      myDeployRequestsTotal: 1,
      inboxUnreadCount: 2,
      contentTemplateOverview: {
        totalTemplates: 5, activeTemplates: 5, draftTemplates: 0, templatedContents: 96,
      },
      contentTaxonomyOverview: {
        totalGroups: 2, enabledGroups: 2, totalNodes: 14, mappedContents: 70,
      },
      contentCreatedDaily: daily(2),
      assetsRegisteredDaily: daily(4),
      contentViewsDaily: daily(120),
    });
    return;
  }

  // 자산 조회: 저장소·폴더·facet·목록 목 응답
  if (path === '/api/assets/accessible-groups') {
    ok(res, { codes: ['ALPHA'], viewAllAllowed: true, groups: [{ code: 'ALPHA', name: 'QA 그룹' }] });
    return;
  }
  if (path === '/api/assets/folders') {
    ok(res, []);
    return;
  }
  if (path === '/api/assets/facets') {
    ok(res, { approvalStatus: [], fileType: [], mimeTypeTopN: [], uploadedDateRangeBuckets: [] });
    return;
  }
  if (path === '/api/assets' && method === 'GET') {
    ok(res, { items: [], total: 0, page: 0, size: 20 });
    return;
  }

  if (path === '/api/admin/system/users' && method === 'GET') {
    if (!canAccess(user, 'USER_ADMIN', 'READ')) {
      fail(res, 403, 'AUTH-004', '접근 권한이 없습니다.');
      return;
    }
    const items = Object.values(QA_USERS).map((u, i) => ({
      userId: u.userId,
      username: u.displayName,
      email: `${u.userId}@example.com`,
      accountStatus: 'ACTIVE',
      roleId: u.role,
      roleName: u.role,
      departmentId: 1,
      departmentName: 'QA 부서',
      phone: '',
      createdAt: '2026-12-28T00:00:00',
      lastLoginAt: null,
      validFrom: null,
      validUntil: null,
      rowNo: i + 1,
    }));
    ok(res, { items, total: items.length, page: 0, size: 20, totalPages: 1 });
    return;
  }

  if (path === '/api/admin/system/users' && method === 'POST') {
    if (!canAccess(user, 'USER_ADMIN', 'CREATE')) {
      fail(res, 403, 'AUTH-004', '접근 권한이 없습니다.');
      return;
    }
    let body: Record<string, unknown> = {};
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      fail(res, 400, 'VALIDATION', '요청 본문이 올바르지 않습니다.');
      return;
    }
    if (typeof body.userId !== 'string' || body.userId.trim().length === 0) {
      fail(res, 400, 'VALIDATION', '사용자ID를 입력하세요.');
      return;
    }
    if (typeof body.userId === 'string' && body.userId.length > 50) {
      fail(res, 400, 'VALIDATION', '사용자ID는 50자 이하여야 합니다.');
      return;
    }
    ok(res, { userId: body.userId }, 201);
    return;
  }

  if (path === '/api/admin/system/users/meta/roles') {
    ok(res, [
      { id: 'SUPER_ADMIN', name: '최고 관리자', label: '최고 관리자' },
      { id: 'EDITOR', name: '편집자', label: '편집자' },
      { id: 'VIEWER', name: '열람자', label: '열람자' },
    ]);
    return;
  }
  if (path === '/api/admin/system/users/meta/departments') {
    ok(res, [{ id: 1, name: 'QA 부서' }]);
    return;
  }
  if (path === '/api/admin/system/code/groups/by-key/TENANT_GROUP') {
    ok(res, { id: 1 });
    return;
  }
  if (/^\/api\/admin\/system\/code\/groups\/\d+\/items/.test(path)) {
    ok(res, [{ id: 1, name: 'QA 그룹', code: 'ALPHA', enabled: true }]);
    return;
  }

  // BFF가 프록시하는 실제 백엔드 경로는 /api/content/* 다.
  if (
    path === '/api/content/site-nodes/tree' ||
    path === '/api/content/site-nodes' ||
    path === '/api/admin/content/site-nodes/tree' ||
    path === '/api/admin/content/site-nodes'
  ) {
    ok(res, []);
    return;
  }
  if ((path === '/api/content/contents' || path === '/api/admin/content/contents') && method === 'GET') {
    ok(res, { items: [], total: 0, page: 0, size: 20, totalPages: 1 });
    return;
  }
  if ((path === '/api/content/contents' || path === '/api/admin/content/contents') && method === 'POST') {
    if (!canAccess(user, 'CONTENT', 'CREATE')) {
      fail(res, 403, 'AUTH-004', '접근 권한이 없습니다.');
      return;
    }
    ok(res, { id: 1 }, 201);
    return;
  }

  // 사이트 상태 점검: 9개 항목(라이선스·메일 포함) 목 결과
  if (path.startsWith('/api/admin/system/health')) {
    const items = [
      ['database', '데이터베이스', 'UP', 'DB 쿼리 응답 정상'],
      ['redis', 'Redis 캐시', 'UP', 'Redis PING 응답 정상'],
      ['search', '검색 엔진', 'UP', 'Elasticsearch 클러스터 상태 정상'],
      ['storage', '스토리지', 'UP', '스토리지 쓰기·조회·삭제 정상'],
      ['worker', 'worker 후처리 큐', 'UP', '후처리 큐 정상'],
      ['publish', '공개 사이트 응답', 'UP', '공개 사이트 응답 200'],
      ['author', '관리자 API 응답', 'UP', '관리자 API 응답 200'],
      ['license', '라이선스', 'DISABLED', '라이선스가 설정되지 않았습니다.'],
      ['mail', '메일 발송 설정', 'DISABLED', '메일 발송이 꺼져 있어 로그로만 남습니다.'],
    ].map(([key, label, status, detail], i) => ({
      key, label, status, detail, cause: null, action: null, latencyMs: 3 + i,
    }));
    const run = {
      id: 1, overallStatus: 'UP', checkedBy: 'qa-super',
      checkedAt: '2027-01-02T09:00:00', items,
    };
    if (path.endsWith('/history')) { ok(res, [run]); return; }
    ok(res, run);
    return;
  }

  // SSO·SCIM 설정: 연결 테스트 패널이 보이는 목 설정
  if (path === '/api/admin/system/identity' && method === 'GET') {
    ok(res, {
      ssoEnabled: false,
      displayName: '회사 계정으로 로그인',
      issuer: 'https://idp.example.com/realms/cms',
      clientId: 'sunset-cms',
      clientSecretConfigured: false,
      scopes: 'openid profile email',
      usernameClaim: 'preferred_username',
      emailClaim: 'email',
      nameClaim: 'name',
      groupsClaim: 'groups',
      roleMapping: {},
      defaultRole: 'VIEWER',
      jitProvisioning: false,
      scimEnabled: false,
      scimTokenConfigured: false,
      scimTokenCreatedAt: null,
      secretEncryptionConfigured: true,
      redirectUri: 'https://cms.example.com/api/auth/callback/oidc',
      scimBasePath: '/api/scim/v2',
      updatedBy: null,
      updatedAt: null,
    });
    return;
  }

  // 경로별 RBAC 거부 (실제 백엔드 @PreAuthorize와 동일 방향) — 직접 URL 접근 검증용.
  const pathResource: Array<[RegExp, string]> = [
    // 메뉴·화면·API 모두 전용 권한 코드 기준이다(RBAC_ADMIN은 권한 관리 전용).
    [/^\/api\/admin\/stats\//, 'STATS'],
    [/^\/api\/admin\/system\/users/, 'USER_ADMIN'],
    [/^\/api\/admin\/system\/requests/, 'ACCOUNT_REQUEST'],
    [/^\/api\/admin\/system\/code/, 'COMMON_CODE'],
    [/^\/api\/admin\/system\/templates/, 'INBOX_TEMPLATE'],
    [/^\/api\/admin\/system\//, 'RBAC_ADMIN'],
    [/^\/api\/admin\/content\/taxonomy/, 'TAXONOMY'],
    [/^\/api\/admin\/content\/deploy/, 'CONTENT_DEPLOY'],
    [/^\/api\/content\/types/, 'CONTENT_TEMPLATE'],
    [/^\/api\/admin\/assets\/trash/, 'ASSET_TRASH'],
    [/^\/api\/admin\/site\/posts/, 'SITE_POST'],
    [/^\/api\/admin\/site\/popups/, 'SITE_POPUP'],
    [/^\/api\/admin\/site\/banners/, 'SITE_BANNER'],
    [/^\/api\/admin\/site\/authors/, 'SITE_AUTHOR'],
    [/^\/api\/admin\/site\/tags/, 'TAXONOMY'],
    [/^\/api\/admin\/site\/cache/, 'SITE_CACHE'],
    [/^\/api\/admin\/site\/search/, 'SEARCH_INDEX'],
    [/^\/api\/admin\/logs\//, 'AUDIT_LOG'],
  ];
  for (const [pattern, resource] of pathResource) {
    if (pattern.test(path) && !canAccess(user, resource, 'READ')) {
      fail(res, 403, 'AUTH-004', '접근 권한이 없습니다.');
      return;
    }
  }

  // 그 외 관리자 API: 빈 성공으로 화면이 깨지지 않게 한다(개별 화면 검증 범위 밖).
  if (method === 'GET') {
    ok(res, { items: [], total: 0, page: 0, size: 20, totalPages: 1 });
    return;
  }
  ok(res, null);
}

export function startMockAuthorApi(): Promise<Server> {
  const server = createServer((req, res) => {
    handle(req, res).catch(() => {
      try {
        fail(res, 500, 'MOCK_ERROR', '목 서버 오류');
      } catch {
        // socket already gone
      }
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(MOCK_AUTHOR_PORT, '127.0.0.1', () => resolve(server));
  });
}

/** 테스트에서 장애 모드 전환/초기화/요청 로그 조회 */
export async function setQaMode(next: QaMode): Promise<void> {
  await fetch(`${MOCK_AUTHOR_URL}/__qa/mode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: next }),
  });
}

export async function resetQaMock(): Promise<void> {
  await fetch(`${MOCK_AUTHOR_URL}/__qa/reset`, { method: 'POST' });
}

export async function qaRequests(): Promise<RequestLog[]> {
  const res = await fetch(`${MOCK_AUTHOR_URL}/__qa/requests`);
  const body = (await res.json()) as { requests: RequestLog[] };
  return body.requests;
}
