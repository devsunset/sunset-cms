# Security Policy

## 비밀값 취급 원칙

- 실제 비밀값(비밀번호, 토큰, 서명 키, pepper 등)은 코드, 설정 파일, 문서, 커밋, 로그에 넣지 않는다.
- 비밀값은 실행 환경에서만 주입한다. 기본값(fallback) 비밀은 두지 않으며, 필수 변수가 없으면 기동이 실패한다.
- `.env*` 실파일은 `.gitignore`로 차단한다. 저장소에는 값 없는 `.env.example` 템플릿만 둔다.
- CI에서 비밀 스캔(gitleaks)을 실행해 재유입을 막는다.

## 주입 방법

- 로컬 개발: `backend/.env.example`을 `backend/.env`로, 프론트 각 앱의 `.env.example`을 `.env.local`로 복사해 값을 채운다.
- 단일 서버(Podman): `podman secret`으로 등록해 Quadlet `Secret=` 또는 systemd credential로 주입한다. 환경 변수 평문 노출보다 파일 마운트(`/run/secrets/...`)를 선호한다.
- Kubernetes: Kubernetes Secret을 외부에서 생성하고, 권고 방식은 External Secrets Operator로 클라우드 비밀 관리자(AWS Secrets Manager, Vault 등)와 동기화하는 것이다. Helm values에 비밀값을 적지 않는다.

변수 목록과 용도는 [docs/operations/environment-variables.md](docs/operations/environment-variables.md)를 참조한다.

## 최초 관리자

초기 스키마에는 시드 계정이 없다. 신규 설치 시 `CMS_BOOTSTRAP_ADMIN_USERID` /
`CMS_BOOTSTRAP_ADMIN_PASSWORD`(12자 이상)를 환경 변수로 주입하면 author 백엔드가
SUPER_ADMIN 계정을 생성하고 첫 로그인 시 비밀번호 변경을 강제한다.
생성 후에는 부트스트랩 비밀번호를 환경에서 제거한다.

## 비밀 교체(로테이션) 절차

1. 새 값을 생성한다(환경마다 다르게, 32자 이상 무작위 권장).
2. 인프라 계정 비밀번호(PostgreSQL/Redis/Elasticsearch/MinIO)는 각 서비스에서 먼저 변경한 뒤, 주입 값을 교체하고 서비스를 재시작한다.
3. `AUTH_SECRET`을 교체하면 기존 NextAuth 세션은 무효화되어 전 사용자 재로그인이 필요하다.
4. `CMS_AUTH_PASSWORD_PEPPER`를 교체하면 기존 비밀번호 해시 검증이 깨진다. 전 계정 비밀번호 재설정과 함께 계획적으로 교체한다.
5. `CMS_STORAGE_SIGNED_URL_SECRET`을 교체하면 기존 서명 URL이 무효화된다.
6. 교체 후 옛 값으로 접속이 실패하는지 확인하고, 교체 사실을 운영 기록에 남긴다(값은 남기지 않는다).

## 과거 커밋된 값에 대한 확인 (2026-12-27)

저장소에 평문으로 커밋됐던 값들은 운영 환경에서 쓰이지 않는 개발·테스트용 값임을
소유자가 확인했다. 따라서 운영 중단 우려 없이 브랜치에서 제거·교체했다.
다만 개발·테스트 환경에서는 노출된 값으로 간주해 교체해야 한다.
소유자 결정(2026-12-27)으로 Git 이력은 보존하지 않고 새 이력으로 교체했다.

## 취약점 신고

보안 취약점을 발견하면 공개 이슈로 올리지 말고 저장소 관리자에게 비공개로 전달한다.
신고에는 재현 절차, 영향 범위, 확인한 버전을 포함하고 실제 비밀값은 포함하지 않는다.
