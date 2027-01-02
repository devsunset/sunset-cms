<#
.SYNOPSIS
  SUNSET CMS 원클릭 설치 (Windows)
.DESCRIPTION
  git clone 후 저장소 루트의 install.bat 를 실행하면 이 스크립트가 호출됩니다.
  하는 일: winget으로 Podman 설치 -> podman machine init/start (WSL2)
           -> 이미지 빌드 -> 기존 데이터 처리 선택
           -> 비밀값 자동 생성/유지(deploy/compose/.env) -> 전체 스택 기동
              (author/publish/worker + PostgreSQL/Redis/Elasticsearch/Silo)
           -> 헬스체크 대기 -> DB 마이그레이션·최초 관리자 확인
           -> 접속 주소와 관리자 계정 안내
  기존 데이터 처리: 실행 시 Y/N으로 고릅니다(설정파일 값과 같은 개념).
    Y = 기존 데이터(컨테이너, 볼륨 6개, 비밀값 .env, 최초 관리자 파일)를
        모두 지우고 전체 설치합니다. .env의 비비밀 설정(포트, IMAGE_TAG 등
        허용목록)과 고객이 직접 넣은 연동 설정(AI/GEO/라이선스/외부 API
        키)만 보존하고, install이 생성한 비밀값은 전부 새로 생성합니다.
    N = 기존 데이터를 유지하고 갱신된 소스만 빌드해 배포합니다. 기존에
        생성된 것이 없으면(최초 설치, .env·관리자 파일 없음 등) 그 부분은
        새로 생성합니다.
    선택은 설치 옵션 파일의 CMS_RESET_EXISTING_DATA=Y|N, 환경변수
    CMS_RESET_EXISTING_DATA, -ResetData(Y)/-KeepData(N), -Yes(Y)로도
    지정할 수 있습니다. 지정이 없고 기존 데이터가 있으면 실행 중 Y/N을
    묻습니다(기본값 N=유지 배포). 비대화형 실행에서 지정이 없으면 N으로
    동작해 데이터를 지우지 않습니다. 이미지 빌드가 실패하면 기존 데이터는
    그대로입니다.
.PARAMETER DryRun
  실제 설치/변경 없이 수행할 단계와 기존 데이터 처리 계획을 출력합니다.
.PARAMETER Yes
  기존 데이터 처리 Y(삭제 후 전체 설치)로 지정합니다(비대화형 실행용).
.PARAMETER ResetData
  기존 데이터 처리 Y: 모두 지우고 전체 설치합니다.
.PARAMETER KeepData
  기존 데이터 처리 N: 유지하고 갱신된 소스만 빌드·배포합니다.
.PARAMETER SearchEngine
  검색 엔진 선택: elasticsearch(기본) 또는 postgres. postgres면 Elasticsearch
  컨테이너를 띄우지 않고 PostgreSQL 직접 검색으로 동작합니다.
.PARAMETER Redis
  Redis를 사용합니다(기본값). 설정 파일·환경변수에서 꺼 둔 경우에도 켭니다.
.PARAMETER NoRedis
  Redis를 사용하지 않습니다(기본은 사용). Redis 컨테이너를 띄우지 않고
  캐시 없이 동작합니다(세션은 DB 저장).
.PARAMETER Storage
  자산 스토리지 선택: cloud(기본, S3 호환 Silo) 또는 server(물리 디렉토리).
  server면 Silo 컨테이너를 띄우지 않고 공유 볼륨을 씁니다.
.PARAMETER Nginx
  nginx(공개 앞단 캐시·압축)를 사용합니다(기본값). 설정 파일·환경변수에서
  꺼 둔 경우에도 켭니다.
.PARAMETER NoNginx
  nginx(공개 앞단 캐시·압축)를 사용하지 않습니다(기본은 사용).
  fe-publish가 공개 포트를 직접 받습니다.
.PARAMETER BrandName
  공개 화면 브랜딩 제품 명칭(기본 SUNSET CMS). 헤더·푸터·제목·파비콘에만
  적용되며 콘텐츠 본문은 바뀌지 않습니다. 설치 옵션 파일
  deploy/compose/install-options.env 에도 적을 수 있습니다.
.PARAMETER BrandLogo
  브랜딩 로고 주소(https 주소 또는 /로 시작하는 경로).
.PARAMETER BrandFavicon
  브랜딩 파비콘 주소.
.PARAMETER DbHa
  PostgreSQL 이중화(복제본+자동 전환 프록시)를 사용합니다(기본은 단일 DB).
  대용량 사이트용이며 deploy/compose/compose.ha.yaml 을 함께 씁니다.
.PARAMETER NoDbHa
  PostgreSQL 이중화를 사용하지 않습니다(기본값). 설정 파일·환경변수에서
  켜 둔 경우에도 끕니다.
  환경변수 CMS_RESET_EXISTING_DATA(Y/N) / CMS_SEARCH_ENGINE /
  CMS_REDIS_ENABLED / CMS_DB_HA_ENABLED 로도
  같은 선택을 할 수 있고, 대화형 실행에서는 설치 중 물어봅니다.
.NOTES
  종료 코드: 0 성공, 2 사용법 오류, 3 Podman/WSL2 설치 실패,
             4 compose 제공자 없음, 5 비밀값/.env 실패,
             6 빌드/기동 실패, 7 헬스체크 시간 초과, 8 관리자 확인 실패,
             9 기존 데이터 처리 선택 오류/취소(기존 데이터 유지),
             10 초기화 실패(볼륨 등 잔존, 새 비밀값 미생성)
  사전 요구: Windows 10 21H2+/11, WSL2(없으면 안내 후 중단), winget.
  Podman 설치 자체는 관리자 권한이 필요 없지만, WSL2 최초 설치는
  관리자 PowerShell에서 'wsl --install' 후 재부팅이 필요합니다.
#>
[CmdletBinding()]
param([switch]$DryRun, [switch]$Yes, [switch]$ResetData, [switch]$KeepData, [string]$SearchEngine, [switch]$Redis, [switch]$NoRedis, [string]$Storage, [switch]$Nginx, [switch]$NoNginx, [string]$BrandName, [string]$BrandLogo, [string]$BrandFavicon, [switch]$DbHa, [switch]$NoDbHa)

$ErrorActionPreference = 'Continue'
if ($env:INSTALL_DRY_RUN -eq '1') { $DryRun = $true }
if ($env:INSTALL_YES -eq '1') { $Yes = $true }
# 기존 데이터 처리 선택 원본값: 명령행 > 환경변수 > 설치 옵션 파일.
# 옵션 파일은 기존 상태 감지 뒤에 읽으므로 여기서는 앞의 둘만 모은다.
$script:ResetDataOpt = ''
$script:ResetDataSource = ''
if ($env:CMS_RESET_EXISTING_DATA) { $script:ResetDataOpt = $env:CMS_RESET_EXISTING_DATA; $script:ResetDataSource = '환경변수' }
if ($Yes -or $ResetData) { $script:ResetDataOpt = 'Y'; $script:ResetDataSource = '옵션' }
if ($KeepData) { $script:ResetDataOpt = 'N'; $script:ResetDataSource = '옵션' }
if ($Redis -and $NoRedis) { Write-Host '[실패] -Redis와 -NoRedis를 함께 쓸 수 없습니다.' -ForegroundColor Red; exit 2 }
if ($Nginx -and $NoNginx) { Write-Host '[실패] -Nginx와 -NoNginx를 함께 쓸 수 없습니다.' -ForegroundColor Red; exit 2 }
if ($DbHa -and $NoDbHa) { Write-Host '[실패] -DbHa와 -NoDbHa를 함께 쓸 수 없습니다.' -ForegroundColor Red; exit 2 }
if ($Redis) { $env:CMS_REDIS_ENABLED = 'true' }
if ($Nginx) { $env:CMS_NGINX_ENABLED = 'true' }
if ($NoDbHa) { $env:CMS_DB_HA_ENABLED = 'false' }
$script:ResetData = ''

$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir
$ComposeFile = 'deploy/compose/compose.yaml'
$EnvFile = 'deploy/compose/.env'
$AdminFile = 'deploy/compose/initial-admin.txt'
$HealthTimeout = 900
if ($env:INSTALL_TIMEOUT) { $HealthTimeout = [int]$env:INSTALL_TIMEOUT }
$VolumeBases = @('postgres-data', 'postgres-replica-data', 'redis-data', 'es-data', 'minio-data', 'cms-storage')
$RequiredKeys = @('POSTGRES_PASSWORD', 'REDIS_PASSWORD', 'ES_PASSWORD', 'MINIO_ROOT_USER',
    'MINIO_ROOT_PASSWORD', 'CMS_AUTH_PASSWORD_PEPPER', 'CMS_STORAGE_SIGNED_URL_SECRET', 'CMS_PREVIEW_EDIT_SECRET',
    'AUTH_SECRET', 'CMS_REVALIDATE_SECRET', 'CMS_BOOTSTRAP_ADMIN_PASSWORD', 'CMS_TEST_ACCOUNT_PASSWORD')
# Y(삭제 후 전체 설치)에서도 보존하는 설정: 비비밀 설정과 고객이 직접 넣은 연동 설정
# (AI/GEO 인용 키, 라이선스, 외부 API 키). install이 생성한 비밀값과
# 그 외 키는 전부 버리고 새로 생성한다.
# SPRING_PROFILES_ACTIVE is not preserved: install is the local/dev
# installer and must come up on the local profile (see install.sh).
$PreserveKeys = @('POSTGRES_USER', 'CMS_BOOTSTRAP_ADMIN_USERID', 'CMS_BOOTSTRAP_ADMIN_EMAIL', 'MINIO_CORS_ALLOW_ORIGIN', 'POSTGRES_PORT', 'REDIS_PORT',
    'ES_PORT', 'MINIO_PORT', 'MINIO_CONSOLE_PORT', 'API_AUTHOR_PORT', 'API_PUBLISH_PORT',
    'WORKER_PORT', 'FE_AUTHOR_PORT', 'FE_PUBLISH_PORT', 'FE_AUTHOR_BIND', 'FE_PUBLISH_BIND', 'IMAGE_TAG',
    'STORAGE_CLOUD_BUCKET', 'STORAGE_CLOUD_PUBLIC_ENDPOINT', 'CORS_ALLOWED_ORIGINS',
    'AUTH_URL', 'FE_PUBLISH_TLS_PORT',
    'NGINX_TLS_CERT', 'NGINX_TLS_KEY', 'NGINX_TLS_CERT_DIR',
    'NGINX_TLS_REDIRECT', 'NGINX_TLS_REDIRECT_PORT', 'NGINX_TRUSTED_PROXIES', 'CMS_TRUSTED_PROXY_HOPS', 'CMS_SECURITY_RATE_LIMIT_TRUSTED_PROXY_HOPS',
    'CMS_AI_PROVIDER', 'CMS_AI_BASE_URL', 'CMS_AI_API_KEY', 'CMS_AI_MODEL', 'CMS_AI_MONTHLY_TOKEN_LIMIT', 'CMS_AI_TIMEOUT_SECONDS',
    'CMS_GEO_CITATION_CRON', 'CMS_GEO_CITATION_SITE_DOMAIN', 'CMS_GEO_CITATION_CHATGPT_API_KEY', 'CMS_GEO_CITATION_CHATGPT_MODEL', 'CMS_GEO_CITATION_CHATGPT_BASE_URL', 'CMS_GEO_CITATION_PERPLEXITY_API_KEY', 'CMS_GEO_CITATION_PERPLEXITY_MODEL', 'CMS_GEO_CITATION_PERPLEXITY_BASE_URL',
    'CMS_GEO_CITATION_GEMINI_API_KEY', 'CMS_GEO_CITATION_GEMINI_MODEL', 'CMS_GEO_CITATION_GEMINI_BASE_URL', 'CMS_GEO_CITATION_CLAUDE_API_KEY', 'CMS_GEO_CITATION_CLAUDE_MODEL', 'CMS_GEO_CITATION_CLAUDE_BASE_URL',
    'CMS_LICENSE_DIR', 'CMS_LICENSE_FILE', 'CMS_LICENSE_PUBLIC_KEY', 'CMS_EXTERNAL_API_KEY', 'CMS_AI_ENABLED', 'CMS_AUTHOR_ORIGIN', 'CMS_CDN_ENABLED', 'CMS_CDN_PURGE_URL', 'CMS_CDN_API_TOKEN', 'CMS_CDN_PUBLIC_BASE_URL', 'CMS_SSO_ENCRYPTION_KEY', 'CMS_SSO_OIDC_CLIENT_SECRET', 'CMS_SCIM_TOKEN', 'CMS_DB_FAILOVER_THRESHOLD', 'CMS_DB_FAILOVER_INTERVAL_SECONDS',
    'CMS_SEARCH_ENGINE', 'CMS_REDIS_ENABLED', 'CMS_DB_HA_ENABLED', 'CMS_STORAGE_TYPE', 'CMS_NGINX_ENABLED', 'CMS_BRAND_NAME', 'CMS_BRAND_LOGO_URL', 'CMS_BRAND_FAVICON_URL', 'COMPOSE_PROFILES')
$NumericKeys = @('CMS_DB_FAILOVER_THRESHOLD', 'CMS_DB_FAILOVER_INTERVAL_SECONDS', 'CMS_TRUSTED_PROXY_HOPS', 'CMS_SECURITY_RATE_LIMIT_TRUSTED_PROXY_HOPS', 'POSTGRES_PORT', 'REDIS_PORT', 'ES_PORT', 'MINIO_PORT', 'MINIO_CONSOLE_PORT',
    'API_AUTHOR_PORT', 'API_PUBLISH_PORT', 'WORKER_PORT', 'FE_AUTHOR_PORT', 'FE_PUBLISH_PORT',
    'FE_PUBLISH_TLS_PORT', 'NGINX_TLS_REDIRECT_PORT',
    'CMS_AI_MONTHLY_TOKEN_LIMIT', 'CMS_AI_TIMEOUT_SECONDS')
$script:BuildEnvTmp = ''

function Step($msg) { Write-Host "`n==> $msg" }
function Info($msg) { Write-Host "    $msg" }
function Warn($msg) { Write-Host "[주의] $msg" -ForegroundColor Yellow }
function Die($code, $msg) {
    if ($script:BuildEnvTmp -and (Test-Path $script:BuildEnvTmp)) {
        Remove-Item $script:BuildEnvTmp -Force -ErrorAction SilentlyContinue
    }
    Write-Host "`n[실패] $msg" -ForegroundColor Red
    exit $code
}
function Test-Cmd($name) { return [bool](Get-Command $name -ErrorAction SilentlyContinue) }
function Join-EnvPath($base, $child) {
    # 환경 변수가 비어 있으면 Join-Path가 오류를 내며 후보 배열 전체가 비므로 건너뛴다.
    if (-not $base) { return '' }
    return Join-Path $base $child
}
function Refresh-Path {
    # $env:PATH 대문자로 쓴다: Windows는 대소문자 구분이 없지만
    # Linux pwsh(스텁 검증)에서는 $env:Path가 별도 변수가 된다.
    # winget 설치 직후 같은 창에서는 PATH가 갱신되지 않아 podman을 못 찾을 수 있다.
    # 레지스트리의 Machine/User PATH를 다시 읽고, 현재 세션 PATH 항목은 유지한다.
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    $sep = [System.IO.Path]::PathSeparator
    $merged = @()
    # 레지스트리 값은 Windows 형식(;)이고 현재 세션 PATH는 OS 구분자를 쓴다.
    foreach ($part in (@("$machine;$user" -split ';') + @($env:PATH -split [regex]::Escape($sep)))) {
        if ($part -and ($merged -notcontains $part)) { $merged += $part }
    }
    $env:PATH = $merged -join $sep
}
function Add-KnownToolPaths {
    # PATH 등록이 늦거나 누락된 설치를 알려진 설치 폴더로 보완한다.
    $candidates = @(
        (Join-EnvPath $env:ProgramFiles 'RedHat\Podman'),
        (Join-EnvPath $env:LOCALAPPDATA 'Programs\RedHat\Podman'),
        (Join-EnvPath $env:LOCALAPPDATA 'Programs\Podman'),
        (Join-EnvPath $env:ProgramFiles 'Podman'),
        (Join-EnvPath $env:ProgramFiles 'Docker'),
        (Join-EnvPath $env:LOCALAPPDATA 'Microsoft\WinGet\Links')
    )
    $sep = [System.IO.Path]::PathSeparator
    foreach ($dir in @($candidates | Where-Object { $_ })) {
        if ((Test-Path (Join-Path $dir 'podman.exe')) -or (Test-Path (Join-Path $dir 'docker-compose.exe'))) {
            if (($env:PATH -split [regex]::Escape($sep)) -notcontains $dir) { $env:PATH = "$dir$sep$env:PATH" }
        }
    }
}
$script:PodmanExe = ''
function Resolve-PodmanExe {
    # podman-compose(Python)는 서브프로세스로 podman을 직접 실행한다.
    # 설치 직후 PATH가 갱신 안 된 세션에서는 그 서브프로세스가
    # FileNotFoundError [WinError 2]로 죽을 수 있어, podman 실행 파일의
    # 전체 경로를 확정하고 설치 폴더를 PATH 맨 앞에 넣어 둔다.
    # 확정된 경로는 compose 호출 시 --podman-path로도 명시 전달한다.
    $candidate = ''
    if ($env:INSTALL_PODMAN_EXE -and (Test-Path $env:INSTALL_PODMAN_EXE)) {
        $candidate = $env:INSTALL_PODMAN_EXE
    } else {
        $cmd = Get-Command 'podman' -ErrorAction SilentlyContinue
        if ($cmd -and $cmd.Source) { $candidate = $cmd.Source }
    }
    if (-not $candidate) {
        $dirs = @(
            (Join-EnvPath $env:ProgramFiles 'RedHat\Podman'),
            (Join-EnvPath $env:LOCALAPPDATA 'Programs\RedHat\Podman'),
            (Join-EnvPath $env:LOCALAPPDATA 'Programs\Podman'),
            (Join-EnvPath $env:ProgramFiles 'Podman'),
            (Join-EnvPath $env:LOCALAPPDATA 'Microsoft\WinGet\Links')
        )
        foreach ($dir in @($dirs | Where-Object { $_ })) {
            foreach ($exe in @('podman.exe', 'podman')) {
                $path = Join-Path $dir $exe
                if (Test-Path $path) { $candidate = $path; break }
            }
            if ($candidate) { break }
        }
    }
    if ($candidate) {
        $script:PodmanExe = $candidate
        $dir = Split-Path -Parent $candidate
        $sep = [System.IO.Path]::PathSeparator
        if ($dir -and (($env:PATH -split [regex]::Escape($sep)) -notcontains $dir)) {
            $env:PATH = "$dir$sep$env:PATH"
        }
    }
    return $script:PodmanExe
}
function Get-EnvValue($Text, $Key) {
    # 같은 키가 여러 번 있으면 마지막 값이 유효하다(compose와 동일).
    $found = [regex]::Matches($Text, "(?m)^$Key=(.*)$")
    if ($found.Count -eq 0) { return '' }
    $value = $found[$found.Count - 1].Groups[1].Value.Trim()
    if ($value.Length -ge 2 -and $value.StartsWith('"') -and $value.EndsWith('"')) {
        $value = $value.Substring(1, $value.Length - 2)
        $value = $value.Replace('\"', '"').Replace('$$', '$').Replace('\\', '\')
    } elseif ($value.Length -ge 2 -and $value.StartsWith("'") -and $value.EndsWith("'")) {
        $value = $value.Substring(1, $value.Length - 2)
    }
    return $value
}
function Format-EnvValue($Value) {
    # 공백·#·$·따옴표가 있으면 인용한다. 인용하지 않으면 # 뒤가
    # 주석으로 잘리고 $가 변수로 확장된다.
    if ($Value -match "[\s#`$`"'\\]") {
        $escaped = $Value.Replace('\', '\\').Replace('"', '\"').Replace('$', '$$')
        return "`"$escaped`""
    }
    return $Value
}
function Read-EnvText {
    if (Test-Path $EnvFile) {
        return [System.IO.File]::ReadAllText((Join-Path $RootDir $EnvFile))
    }
    return ''
}
function Write-Utf8NoBom($Path, $Text) {
    # compose 파서가 BOM/CR에 민감하므로 BOM 없는 UTF-8 + LF로 쓴다.
    # 절대 경로(빌드용 임시 env 등)는 그대로 쓴다. Windows PowerShell 5.1의
    # Join-Path는 절대 경로 자식을 버리지 않고 부모 뒤에 붙여
    # "C:\repo\C:\Users\...\Temp\x.env" 같은 잘못된 경로를 만들고,
    # WriteAllText가 "The given path's format is not supported."로 실패한다.
    $fullPath = $Path
    if (-not [System.IO.Path]::IsPathRooted($Path)) { $fullPath = Join-Path $RootDir $Path }
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($fullPath, ($Text -replace "`r`n", "`n"), $enc)
}

function Restrict-FileAcl($Path) {
    # 비밀 파일은 현재 사용자만 읽을 수 있게 ACL을 제한한다(상속 제거).
    try {
        $user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
        & icacls $Path /inheritance:r /grant:r "${user}:(R,W)" *> $null
        if ($LASTEXITCODE -ne 0) { Warn "$Path ACL 제한에 실패했습니다. 파일 속성 > 보안에서 본인만 접근하도록 확인하세요." }
    } catch {
        Warn "$Path ACL 제한에 실패했습니다: $($_.Exception.Message)"
    }
}

if (-not (Test-Path $ComposeFile)) {
    Die 2 "저장소 루트에서 실행해야 합니다($ComposeFile 를 찾을 수 없음). git clone 한 폴더에서 install.bat 를 실행하세요."
}
Write-Host ''
Write-Host '  ███████╗██╗   ██╗███╗   ██╗███████╗███████╗████████╗'
Write-Host '  ██╔════╝██║   ██║████╗  ██║██╔════╝██╔════╝╚══██╔══╝'
Write-Host '  ███████╗██║   ██║██╔██╗ ██║███████╗█████╗     ██║   '
Write-Host '  ╚════██║██║   ██║██║╚██╗██║╚════██║██╔══╝     ██║   '
Write-Host '  ███████║╚██████╔╝██║ ╚████║███████║███████╗   ██║   '
Write-Host '  ╚══════╝ ╚═════╝ ╚═╝  ╚═══╝╚══════╝╚══════╝   ╚═╝   '
Write-Host '       ───────────────  C · M · S  ───────────────'
Write-Host '              콘텐츠 관리 시스템 원클릭 설치'
# 설정파일 값은 배너 직후 삭제 확인에 필요하므로 여기서 먼저 읽는다.
if (-not $script:ResetDataOpt -and (Test-Path 'deploy/compose/install-options.env')) {
    foreach ($line in [System.IO.File]::ReadAllLines((Join-Path $RootDir 'deploy/compose/install-options.env'))) {
        if ($line -match '^CMS_RESET_EXISTING_DATA=(.*)$') { $script:ResetDataOpt = $Matches[1].Trim(); $script:ResetDataSource = '설정파일' }
    }
}
Write-Host ''
Write-Host '============================================================'
Write-Host '  설치 설정 선택'
Write-Host '============================================================'
Write-Host '  설치를 시작하기 전에, 아래 7가지 설정을 차례로 고릅니다.'
Write-Host '  각 항목의 설명을 보고 번호 또는 Y/N을 입력하세요.'
Write-Host '  그냥 Enter를 누르면 [기본값]으로 진행합니다.'
Write-Host ''
Write-Host '  미리 정해 두고 싶으면 이 파일을 복사해 값을 고친 뒤 실행하세요:'
Write-Host '    deploy/compose/install-options.env.example'
Write-Host '      -> deploy/compose/install-options.env'
Write-Host '  파일이 없어도 됩니다. 아래 질문에 답하면 됩니다.'
if ($script:ResetDataOpt) {
    Write-Host "  기존 데이터 처리 선택: $($script:ResetDataOpt.ToUpper()) ($($script:ResetDataSource)에서 지정됨)"
}
Write-Host '============================================================'
# 설정파일·환경변수로 Y가 지정된 경우 이중 확인: 배너 직후 삭제 경고를
# 명시하고 confirm을 받은 뒤에만 진행한다. -Yes/-ResetData로 직접
# 지정한 경우와 N인 경우에는 이 확인을 묻지 않는다.
if ($script:ResetDataOpt -match '^(?i:y|yes|true|1)$' -and $script:ResetDataSource -ne '옵션') {
    Write-Host ''
    Write-Host '!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!' -ForegroundColor Red
    Write-Host "[주의] $($script:ResetDataSource)에 CMS_RESET_EXISTING_DATA=Y 로 설정되어 있습니다." -ForegroundColor Red
    Write-Host '       진행하면 기존 SUNSET CMS 데이터가 모두 삭제됩니다.' -ForegroundColor Red
    Write-Host '       삭제 대상: 컨테이너, 볼륨 6개(DB·Redis·검색·스토리지),' -ForegroundColor Red
    Write-Host '       비밀값 deploy/compose/.env, 최초 관리자 파일. 삭제하면 복구할 수 없습니다.' -ForegroundColor Red
    Write-Host '!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!' -ForegroundColor Red
    if ($DryRun) {
        Info '[dry-run] 실제 실행에서는 위 삭제 경고를 확인(confirm)받은 뒤 진행합니다.'
    } elseif ([Environment]::UserInteractive -and -not [Console]::IsInputRedirected) {
        $confirmAnswer = Read-Host '기존 데이터를 모두 삭제하고 전체 설치를 진행하시겠습니까? [y/N]'
        if ($confirmAnswer -match '^(?i:y|yes)$') {
            Info '삭제 확인 완료. 전체 설치를 진행합니다.'
        } else {
            Die 9 '사용자가 삭제 확인을 취소했습니다. 기존 데이터는 그대로입니다. 유지 배포하려면 CMS_RESET_EXISTING_DATA=N 으로 바꾸거나 -KeepData 로 다시 실행하세요.'
        }
    } else {
        Die 9 'CMS_RESET_EXISTING_DATA=Y 이지만 비대화형 실행이라 삭제 확인을 받을 수 없습니다. 기존 데이터는 그대로입니다. 삭제를 확정하려면 -Yes 로 다시 실행하세요.'
    }
}
Write-Host '[안내] 설치 설정은 지금 처음에 모두 고릅니다. (설치 단계는 전체 10단계입니다)'
if ($DryRun) { Write-Host '  (드라이런이라 지금은 질문하지 않고 기본값으로 계획만 보여 줍니다.)' }

# 잘못 입력하면 기본값으로 진행하지 않고 다시 묻는다.
function Read-Choice12($Default = '1') {
    while ($true) {
        if ($Default -eq '2') { $answer = Read-Host '  입력 [1/2, 기본값 2]' } else { $answer = Read-Host '  입력 [1/2]' }
        if ($null -eq $answer -or $answer -eq '') { return $Default }
        if ($answer -eq '1') { return '1' }
        if ($answer -eq '2') { return '2' }
        Write-Host "  [주의] 1 또는 2로 입력해 주세요. (입력값: $answer)"
    }
}
function Read-YesNo($Default) {
    while ($true) {
        if ($Default -eq 'Y') { $answer = Read-Host '  입력 [Y/n]' } else { $answer = Read-Host '  입력 [y/N]' }
        if ($null -eq $answer -or $answer -eq '') { return $Default }
        if ($answer -match '^(y|yes)$') { return 'Y' }
        if ($answer -match '^(n|no)$') { return 'N' }
        Write-Host "  [주의] Y 또는 N으로 입력해 주세요. (입력값: $answer)"
    }
}
# 설정 선택은 WSL2·Podman 확인보다 먼저, 배너 직후에 전부 묻는다.
# 명령행·환경변수·설정파일로 명시한 값만 다시 묻지 않는다.
# 기존 .env 값은 질문을 건너뛰는 근거가 아니다: Y(모두 지우고 새로 설치)면
# 표준 기본값으로, N(유지)이면 기존값을 기본값으로 삼아 2~7번을 전부 다시 묻는다.
$script:EarlyOptions = @{}
if (Test-Path 'deploy/compose/install-options.env') {
    foreach ($line in [System.IO.File]::ReadAllLines((Join-Path $RootDir 'deploy/compose/install-options.env'))) {
        if ($line -match '^([A-Z_]+)=(.*)$') { $script:EarlyOptions[$Matches[1]] = $Matches[2].Trim() }
    }
}
$script:EarlyEnvText = Read-EnvText
function Test-EarlySpecified($Key, $Current) {
    if ($Current) { return $true }
    if ([Environment]::GetEnvironmentVariable($Key)) { return $true }
    if ($script:EarlyOptions.ContainsKey($Key) -and $script:EarlyOptions[$Key]) { return $true }
    return $false
}
if (-not $DryRun -and -not $Yes -and [Environment]::UserInteractive -and -not [Console]::IsInputRedirected) {
    # 항목마다 제목·선택지 설명·입력란을 나눠 보여 주고, 고른 값을 바로 확인시킨다.
    if (-not $script:ResetDataOpt) {
        Write-Host ''
        Write-Host '[설정 1/7] 기존 데이터는 어떻게 할까요?'
        Write-Host '  Y  모두 지우고 처음부터 새로 설치합니다.'
        Write-Host '     기존 콘텐츠·계정·파일이 삭제되며 복구할 수 없습니다.'
        Write-Host '  N  기존 데이터를 그대로 두고, 바뀐 프로그램만 새로 배포합니다. [기본값]'
        Write-Host '     처음 설치라면 없는 항목만 새로 만듭니다.'
        $script:ResetDataOpt = Read-YesNo 'N'; $script:ResetDataSource = '설정 선택'
        if ($script:ResetDataOpt -eq 'Y') { Write-Host '  -> 선택: Y (모두 지우고 새로 설치)' } else { Write-Host '  -> 선택: N (기존 데이터 유지)' }
    }
    if ($script:ResetDataOpt -eq 'Y') {
        $searchDefault = '1'; $redisDefault = 'Y'; $storageDefault = '1'; $nginxDefault = 'Y'; $dbHaDefault = 'N'; $brandDefault = ''
    } else {
        $searchDefault = if ((Get-EnvValue $script:EarlyEnvText 'CMS_SEARCH_ENGINE') -match '^(?i:postgres|postgresql)$') { '2' } else { '1' }
        $redisDefault = if ((Get-EnvValue $script:EarlyEnvText 'CMS_REDIS_ENABLED') -match '^(?i:false|0|no)$') { 'N' } else { 'Y' }
        $storageDefault = if ((Get-EnvValue $script:EarlyEnvText 'CMS_STORAGE_TYPE') -eq 'server') { '2' } else { '1' }
        $nginxDefault = if ((Get-EnvValue $script:EarlyEnvText 'CMS_NGINX_ENABLED') -match '^(?i:false|0|no)$') { 'N' } else { 'Y' }
        $dbHaDefault = if ((Get-EnvValue $script:EarlyEnvText 'CMS_DB_HA_ENABLED') -match '^(?i:true|1|yes)$') { 'Y' } else { 'N' }
        $brandDefault = Get-EnvValue $script:EarlyEnvText 'CMS_BRAND_NAME'
    }
    if (-not (Test-EarlySpecified 'CMS_SEARCH_ENGINE' $SearchEngine)) {
        Write-Host ''
        Write-Host '[설정 2/7] 검색은 어떤 방식으로 할까요?'
        Write-Host '  1  Elasticsearch — 검색 전용 서버를 함께 실행합니다. [기본값·권장]'
        Write-Host '     검색이 빠르고 정확합니다. 메모리를 조금 더 씁니다.'
        Write-Host '  2  PostgreSQL — 별도 서버 없이 데이터베이스로 검색합니다.'
        Write-Host '     가볍게 시작할 때 좋고, 콘텐츠가 많아지면 1번이 유리합니다.'
        if ((Read-Choice12 $searchDefault) -eq '2') { $SearchEngine = 'postgres' } else { $SearchEngine = 'elasticsearch' }
        if ($SearchEngine -eq 'postgres') { Write-Host '  -> 선택: 2 PostgreSQL' } else { Write-Host '  -> 선택: 1 Elasticsearch' }
    }
    if (-not $NoRedis -and -not (Test-EarlySpecified 'CMS_REDIS_ENABLED' '')) {
        Write-Host ''
        Write-Host '[설정 3/7] Redis 캐시를 사용할까요?'
        Write-Host '  Y  사용합니다. 공개 페이지가 더 빠르게 열립니다. [기본값·권장]'
        Write-Host '  N  사용하지 않습니다. 메모리를 아낄 수 있지만 페이지가 느려질 수 있습니다.'
        if ((Read-YesNo $redisDefault) -eq 'N') { $env:CMS_REDIS_ENABLED = 'false' } else { $env:CMS_REDIS_ENABLED = 'true' }
        if ($env:CMS_REDIS_ENABLED -eq 'true') { Write-Host '  -> 선택: Y 사용' } else { Write-Host '  -> 선택: N 사용 안 함' }
    }
    if (-not (Test-EarlySpecified 'CMS_STORAGE_TYPE' $Storage)) {
        Write-Host ''
        Write-Host '[설정 4/7] 이미지·첨부 파일은 어디에 저장할까요?'
        Write-Host '  1  S3 호환 스토리지 — 파일 전용 저장 서버를 함께 실행합니다. [기본값·권장]'
        Write-Host '  2  서버 폴더 — 이 서버의 폴더(공유 볼륨)에 저장합니다. 구성이 단순합니다.'
        if ((Read-Choice12 $storageDefault) -eq '2') { $Storage = 'server' } else { $Storage = 'cloud' }
        if ($Storage -eq 'server') { Write-Host '  -> 선택: 2 서버 폴더' } else { Write-Host '  -> 선택: 1 S3 호환 스토리지' }
    }
    if (-not $NoNginx -and -not (Test-EarlySpecified 'CMS_NGINX_ENABLED' '')) {
        Write-Host ''
        Write-Host '[설정 5/7] 공개 사이트 앞단에 nginx를 둘까요?'
        Write-Host '  Y  둡니다. 페이지 캐시와 압축으로 방문자에게 더 빠르게 보여 줍니다. [기본값·권장]'
        Write-Host '  N  두지 않습니다. 공개 사이트가 직접 응답합니다.'
        if ((Read-YesNo $nginxDefault) -eq 'N') { $env:CMS_NGINX_ENABLED = 'false' } else { $env:CMS_NGINX_ENABLED = 'true' }
        if ($env:CMS_NGINX_ENABLED -eq 'true') { Write-Host '  -> 선택: Y 사용' } else { Write-Host '  -> 선택: N 사용 안 함' }
    }
    if (-not $DbHa -and -not (Test-EarlySpecified 'CMS_DB_HA_ENABLED' '')) {
        Write-Host ''
        Write-Host '[설정 6/7] 데이터베이스를 이중화할까요?'
        Write-Host '  N  하지 않습니다. 데이터베이스 1대로 운영합니다. [기본값]'
        Write-Host '     대부분의 사이트는 이 선택이면 충분합니다.'
        Write-Host '  Y  합니다. 복제본을 두고 장애 시 자동으로 전환합니다.'
        Write-Host '     방문자가 아주 많은 대용량 사이트용입니다.'
        if ((Read-YesNo $dbHaDefault) -eq 'Y') { $env:CMS_DB_HA_ENABLED = 'true' } else { $env:CMS_DB_HA_ENABLED = 'false' }
        if ($env:CMS_DB_HA_ENABLED -eq 'true') { Write-Host '  -> 선택: Y 이중화' } else { Write-Host '  -> 선택: N 단일 데이터베이스' }
    }
    # 브랜딩은 명칭을 바꿀 때만 로고·파비콘까지 이어서 묻는다.
    if (-not $PSBoundParameters.ContainsKey('BrandName') -and -not (Test-EarlySpecified 'CMS_BRAND_NAME' '')) {
        Write-Host ''
        Write-Host '[설정 7/7] 공개 화면에 어떤 이름을 보여 줄까요?'
        $brandLabel = if ($brandDefault) { $brandDefault } else { 'SUNSET CMS' }
        Write-Host "  Enter만 누르면 $brandLabel 로 표시합니다. [기본값]"
        Write-Host '  다른 이름을 쓰려면 그대로 입력하세요. (예: 우리 회사 CMS)'
        Write-Host '  설치 후에도 관리자 > 사이트 관리 > 브랜딩에서 바꿀 수 있습니다.'
        $answer = Read-Host "  이름 입력 [$brandLabel]"
        if ($answer) {
            $env:CMS_BRAND_NAME = $answer
            Write-Host "  -> 선택: $answer"
            if (-not $PSBoundParameters.ContainsKey('BrandLogo')) {
                Write-Host ''
                Write-Host '  [7-1] 로고 이미지 주소가 있나요?'
                Write-Host '    https 주소 또는 /로 시작하는 경로를 입력하세요.'
                Write-Host '    없으면 Enter만 누르세요. 기본 로고를 씁니다.'
                $answer = Read-Host '    로고 주소 입력'
                if ($answer) { $env:CMS_BRAND_LOGO_URL = $answer; Write-Host "    -> 선택: $answer" } else { Write-Host '    -> 선택: 기본 로고' }
            }
            if (-not $PSBoundParameters.ContainsKey('BrandFavicon')) {
                Write-Host ''
                Write-Host '  [7-2] 파비콘(브라우저 탭 아이콘) 주소가 있나요?'
                Write-Host '    없으면 Enter만 누르세요. 기본 아이콘을 씁니다.'
                $answer = Read-Host '    파비콘 주소 입력'
                if ($answer) { $env:CMS_BRAND_FAVICON_URL = $answer; Write-Host "    -> 선택: $answer" } else { Write-Host '    -> 선택: 기본 아이콘' }
            }
        } else {
            # Enter: N이면 기존 이름 유지, Y면 기본 이름으로 새로 시작(기존 로고·파비콘도 버린다)
            $env:CMS_BRAND_NAME = $brandLabel
            if ($script:ResetDataOpt -eq 'Y') { $env:CMS_BRAND_LOGO_URL = ''; $env:CMS_BRAND_FAVICON_URL = '' }
            Write-Host "  -> 선택: $brandLabel"
        }
    }
    Write-Host ''
    Write-Host '============================================================'
    Write-Host '  설정 선택이 끝났습니다. 위 선택대로 설치를 시작합니다.'
    Write-Host '============================================================'
    Info '이제 WSL2·Podman 확인부터 설치를 진행합니다.'
}

# 건너뛴 항목(이미 지정된 값·기존 .env·기본값)까지 현재 선택을 한 번에 보여 준다.
function Get-SummaryValue($Key, $Current) {
    if ($Current) { return $Current }
    $fromEnv = [Environment]::GetEnvironmentVariable($Key)
    if ($fromEnv) { return $fromEnv }
    if ($script:EarlyOptions.ContainsKey($Key) -and $script:EarlyOptions[$Key]) { return $script:EarlyOptions[$Key] }
    $fromDotEnv = Get-EnvValue $script:EarlyEnvText $Key
    if ($fromDotEnv) { return $fromDotEnv }
    return ''
}
$summaryReset = if ($script:ResetDataOpt -match '^(?i:y|yes|true|1)$') { 'Y (모두 지우고 새로 설치)' } else { 'N (기존 데이터 유지)' }
$summarySearch = if ((Get-SummaryValue 'CMS_SEARCH_ENGINE' $SearchEngine) -match '^(?i:postgres|postgresql)$') { 'PostgreSQL' } else { 'Elasticsearch' }
$summaryRedis = if ($NoRedis -or (Get-SummaryValue 'CMS_REDIS_ENABLED' '') -match '^(?i:false|0|no)$') { '사용 안 함' } else { '사용' }
$summaryStorage = if ((Get-SummaryValue 'CMS_STORAGE_TYPE' $Storage) -eq 'server') { '서버 폴더' } else { 'S3 호환 스토리지' }
$summaryNginx = if ($NoNginx -or (Get-SummaryValue 'CMS_NGINX_ENABLED' '') -match '^(?i:false|0|no)$') { '사용 안 함' } else { '사용' }
$summaryDbHa = if (-not $NoDbHa -and ($DbHa -or (Get-SummaryValue 'CMS_DB_HA_ENABLED' '') -match '^(?i:true|1|yes)$')) { '이중화' } else { '단일 데이터베이스' }
$summaryBrand = Get-SummaryValue 'CMS_BRAND_NAME' $BrandName
if (-not $summaryBrand) { $summaryBrand = 'SUNSET CMS (기본)' }
Write-Host ''
Write-Host '============================================================'
Write-Host '  설치 선택 요약'
Write-Host '============================================================'
Write-Host "  기존 데이터 처리 : $summaryReset"
Write-Host "  검색 방식        : $summarySearch"
Write-Host "  Redis 캐시       : $summaryRedis"
Write-Host "  파일 저장 위치   : $summaryStorage"
Write-Host "  nginx 앞단       : $summaryNginx"
Write-Host "  데이터베이스     : $summaryDbHa"
Write-Host "  공개 화면 이름   : $summaryBrand"
Write-Host '============================================================'
if ($DryRun) { Info '드라이런 모드: 실제 설치/변경 없이 단계와 기존 데이터 처리 계획만 출력합니다.' }

# ------------------------------------------------------------------ WSL2 확인
Step '1/10 WSL2 확인'
$wslOk = $false
if (Test-Cmd 'wsl') {
    & wsl --status *> $null
    if ($LASTEXITCODE -eq 0) { $wslOk = $true }
}
if ($wslOk) {
    Info 'WSL2 사용 가능'
} elseif ($DryRun) {
    Info '[dry-run] WSL2가 없으면 wsl --update와 wsl --install --no-distribution으로 자동 복구를 시도하고, 그래도 안 되면 재부팅을 안내하고 중단합니다.'
} else {
    Warn 'WSL2가 준비되지 않아 자동 복구를 시도합니다(wsl --update).'
    if (Test-Cmd 'wsl') {
        & wsl --update
        & wsl --status *> $null
        if ($LASTEXITCODE -eq 0) { $wslOk = $true }
    }
    if (-not $wslOk -and (Test-Cmd 'wsl')) {
        Info 'WSL을 설치합니다(wsl --install --no-distribution).'
        & wsl --install --no-distribution
        & wsl --status *> $null
        if ($LASTEXITCODE -eq 0) { $wslOk = $true }
    }
    if ($wslOk) {
        Info 'WSL2 자동 복구 완료'
    } else {
        Die 3 'WSL2 자동 복구에 실패했습니다. PC를 재부팅한 뒤 install.bat 를 다시 실행하세요. 그래도 안 되면 관리자 권한 PowerShell에서 "wsl --install" 을 실행하고 재부팅하세요.'
    }
}

# ---------------------------------------------------------------- Podman 설치
Step '2/10 Podman 확인'
Refresh-Path
Add-KnownToolPaths
Resolve-PodmanExe | Out-Null
if (Test-Cmd 'podman') {
    Info "Podman 이미 설치됨: $(& podman --version)"
} elseif ($DryRun) {
    Info '[dry-run] winget install --id RedHat.Podman -e --accept-source-agreements --accept-package-agreements'
} else {
    if (-not (Test-Cmd 'winget')) {
        Die 3 'winget을 찾을 수 없습니다. Microsoft Store에서 "앱 설치 관리자(App Installer)"를 설치하거나 https://podman.io 에서 Podman을 직접 설치한 뒤 다시 실행하세요.'
    }
    Info 'winget으로 Podman을 설치합니다(RedHat.Podman).'
    & winget install --id RedHat.Podman -e --accept-source-agreements --accept-package-agreements
    Refresh-Path
    Add-KnownToolPaths
    Resolve-PodmanExe | Out-Null
    if (-not (Test-Cmd 'podman')) {
        Die 3 'Podman 설치 후에도 podman 명령을 찾을 수 없습니다. 새 PowerShell 창을 열어 저장소 폴더에서 install.bat 를 다시 실행하세요. 그래도 안 되면 Podman Desktop을 한 번 실행한 뒤 다시 시도하세요.'
    }
}

# ------------------------------------------------------------- Podman 머신
Step '3/10 Podman 머신 확인 (init/start)'
if ($DryRun) {
    Info '[dry-run] 머신이 없으면 podman machine init --cpus 4 --memory 8192 --disk-size 60, 중지 상태면 podman machine start'
} else {
    & podman machine inspect *> $null
    if ($LASTEXITCODE -ne 0) {
        Info 'Podman 머신이 없어 새로 만듭니다(CPU 4, 메모리 8GB, 디스크 60GB).'
        & podman machine init --cpus 4 --memory 8192 --disk-size 60
        if ($LASTEXITCODE -ne 0) {
            Warn 'Podman 머신 생성에 실패해 자동 복구 후 다시 시도합니다(WSL 업데이트, WSL 종료).'
            if (Test-Cmd 'wsl') { & wsl --update; & wsl --shutdown }
            Start-Sleep -Seconds 5
            & podman machine init --cpus 4 --memory 8192 --disk-size 60
            if ($LASTEXITCODE -ne 0) {
                Die 3 'Podman 머신 생성 자동 복구에 실패했습니다. PC를 재부팅한 뒤 install.bat 를 다시 실행하세요. 그래도 안 되면 BIOS/UEFI 가상화 활성화를 확인하세요.'
            }
        }
    } else {
        Info '기존 Podman 머신 사용'
    }
    & podman info *> $null
    if ($LASTEXITCODE -ne 0) {
        $machineStarted = $false
        for ($attempt = 1; $attempt -le 3; $attempt++) {
            Info "Podman 머신을 시작합니다(시도 $attempt/3)."
            & podman machine start
            for ($wait = 0; $wait -lt 6; $wait++) {
                & podman info *> $null
                if ($LASTEXITCODE -eq 0) { $machineStarted = $true; break }
                Start-Sleep -Seconds 5
            }
            if ($machineStarted) { break }
            if ($attempt -lt 3) {
                Warn 'Podman 머신이 시작되지 않아 자동 복구합니다(WSL 업데이트, 머신 중지, WSL 종료 후 재시작).'
                if (Test-Cmd 'wsl') { & wsl --update }
                & podman machine stop *> $null
                if (Test-Cmd 'wsl') { & wsl --shutdown }
                Start-Sleep -Seconds 5
            }
        }
        if (-not $machineStarted) {
            Die 3 'Podman 머신 자동 복구에 실패했습니다. PC를 재부팅한 뒤 install.bat 를 다시 실행하세요.'
        }
        Info 'Podman 머신 시작 완료'
    } else {
        Info 'Podman 머신 이미 실행 중'
    }
    # Elasticsearch용 커널 설정(머신 안). 실패해도 기동은 시도한다.
    # 기존 머신 메모리 확인(8GB 미만이면 ES 포함 스택이 실패할 수 있다)
    try {
        $machineInfo = & podman machine inspect --format '{{.Resources.Memory}}' 2>$null
        $memMb = 0
        if ([int]::TryParse(("$machineInfo").Trim(), [ref]$memMb) -and $memMb -gt 0 -and $memMb -lt 8192) {
            Warn "Podman 머신 메모리가 ${memMb}MB로 8GB 미만입니다. 머신을 중지한 뒤 'podman machine set --memory 8192'로 늘리고 다시 실행하세요."
        }
    } catch { }
    & podman machine ssh 'sudo sysctl -w vm.max_map_count=262144' *> $null
    if ($LASTEXITCODE -ne 0) {
        Warn '머신 안 vm.max_map_count 설정에 실패했습니다. Elasticsearch가 기동하지 못하면 수동 실행: podman machine ssh "sudo sysctl -w vm.max_map_count=262144"'
    }
}

# ------------------------------------------------------- compose 제공자 확인
Step '4/10 compose 제공자 확인'
$Compose = $null
# podman compose가 docker-compose.exe에 위임하면 Podman 머신의 Docker API
# 파이프(npipe:////./pipe/podman-machine-default)가 떠 있어야 한다.
# win-sshproxy가 뜨지 않으면 podman 자체 명령은 되는데 compose만
# "failed to connect to the docker API"로 실패한다. 아래에서 검사·복구한다.
$script:ComposeUsesDockerApi = $false
function Add-PathDir($dir) {
    if (-not $dir) { return }
    $sep = [System.IO.Path]::PathSeparator
    if (($env:PATH -split [regex]::Escape($sep)) -notcontains $dir) {
        $env:PATH = "$dir$sep$env:PATH"
    }
}
function Resolve-DockerComposeExe {
    # docker-compose는 설치돼 있어도 PATH에 없을 수 있다(winget 설치 직후
    # 세션, WinGet Links 미등록 등). 알려진 설치 위치까지 탐색해 전체
    # 경로를 확정하고 그 폴더를 PATH 맨 앞에 넣어 서브프로세스에도 반영한다.
    if ($env:INSTALL_DOCKER_COMPOSE_EXE -and (Test-Path $env:INSTALL_DOCKER_COMPOSE_EXE)) {
        Add-PathDir (Split-Path -Parent $env:INSTALL_DOCKER_COMPOSE_EXE)
        return $env:INSTALL_DOCKER_COMPOSE_EXE
    }
    $cmd = Get-Command 'docker-compose' -ErrorAction SilentlyContinue
    if ($cmd -and $cmd.Source) { return $cmd.Source }
    $dirs = @(
        (Join-EnvPath $env:LOCALAPPDATA 'Microsoft\WinGet\Links'),
        (Join-EnvPath $env:LOCALAPPDATA 'Programs\Docker'),
        (Join-EnvPath $env:ProgramFiles 'Docker\Docker\resources\bin'),
        (Join-EnvPath $env:ProgramFiles 'Docker'),
        (Join-EnvPath $env:LOCALAPPDATA 'Microsoft\WindowsApps')
    )
    foreach ($dir in @($dirs | Where-Object { $_ })) {
        foreach ($exe in @('docker-compose.exe', 'docker-compose')) {
            $path = Join-Path $dir $exe
            if (Test-Path $path) {
                Add-PathDir $dir
                return $path
            }
        }
    }
    return ''
}
function Find-PodmanComposeEarly {
    # podman-compose(PATH / Python Scripts / 모듈) 탐색. 정식 탐색 함수
    # Find-PodmanCompose는 파이프 복구 단계에 정의돼 있어, 제공자 확인
    # 단계에서는 같은 기준으로 여기서 먼저 찾는다.
    if (Test-Cmd 'podman-compose') {
        $cmd = Get-Command 'podman-compose' -ErrorAction SilentlyContinue
        if ($cmd -and $cmd.Source) { return @($cmd.Source) }
        return @('podman-compose')
    }
    $dirs = @()
    foreach ($py in @('py', 'python')) {
        if (-not (Test-Cmd $py)) { continue }
        $base = (& $py -m site --user-base 2>$null | Out-String).Trim()
        if ($base) { $dirs += (Join-Path $base 'Scripts') }
    }
    if ($env:APPDATA) {
        foreach ($dir in @(Get-ChildItem (Join-EnvPath $env:APPDATA 'Python') -Directory -ErrorAction SilentlyContinue)) {
            $dirs += (Join-Path $dir.FullName 'Scripts')
        }
    }
    foreach ($scripts in @($dirs | Select-Object -Unique)) {
        foreach ($exe in @('podman-compose.exe', 'podman-compose')) {
            $candidate = Join-Path $scripts $exe
            if (Test-Path $candidate) {
                Add-PathDir $scripts
                return @($candidate)
            }
        }
    }
    foreach ($py in @('py', 'python')) {
        if (-not (Test-Cmd $py)) { continue }
        & $py -m podman_compose version *> $null
        if ($LASTEXITCODE -eq 0) { return @($py, '-m', 'podman_compose') }
    }
    return $null
}
function Test-PodmanCompose {
    if (-not (Test-Cmd 'podman')) { return $false }
    $out = & podman compose version 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { return $false }
    if ($out -match 'docker-compose') { $script:ComposeUsesDockerApi = $true }
    return $true
}
function Get-PodmanMachineName {
    $names = & podman machine list --format '{{.Name}}' 2>$null
    foreach ($name in @($names)) {
        $trimmed = "$name".Trim().TrimEnd('*')
        if ($trimmed) { return $trimmed }
    }
    return 'podman-machine-default'
}
function Resolve-ComposeProvider {
    # 제공자 탐색 전체: PATH 갱신 -> docker-compose 전체 경로 확정 ->
    # podman compose 위임 확인 -> podman-compose 탐색 순으로 찾는다.
    Refresh-Path
    Add-KnownToolPaths
    Resolve-PodmanExe | Out-Null
    $dockerComposeExe = Resolve-DockerComposeExe
    if (Test-PodmanCompose) {
        Info 'podman compose 사용'
        return @('podman', 'compose')
    }
    $podmanCompose = Find-PodmanComposeEarly
    if ($podmanCompose) {
        $script:ComposeUsesDockerApi = $false
        Info "podman-compose 사용: $($podmanCompose -join ' ')"
        return $podmanCompose
    }
    if ($dockerComposeExe) {
        # podman compose 위임이 안 되면 docker-compose 전체 경로로 직접 쓴다.
        # docker-compose는 기본으로 Docker 데몬을 찾으므로, Podman 머신의
        # Docker API 파이프를 DOCKER_HOST로 명시해야 연결된다.
        if (-not $env:DOCKER_HOST) {
            $env:DOCKER_HOST = "npipe:////./pipe/$(Get-PodmanMachineName)"
            Info "DOCKER_HOST=$($env:DOCKER_HOST) (Podman 머신 Docker API 파이프)"
        }
        $script:ComposeUsesDockerApi = $true
        Info "docker-compose 사용: $dockerComposeExe"
        return @($dockerComposeExe)
    }
    return $null
}
$Compose = Resolve-ComposeProvider
if (-not $Compose -and $DryRun) {
    Info '[dry-run] compose 제공자가 없으면 winget으로 Docker.DockerCompose를 설치합니다.'
    $Compose = @('podman', 'compose')
} elseif (-not $Compose) {
    if (-not (Test-Cmd 'winget')) {
        Die 4 'compose 제공자가 없고 winget도 없습니다. docker-compose 또는 podman-compose를 설치한 뒤 다시 실행하세요.'
    }
    Info 'compose 제공자가 없어 winget으로 docker-compose를 설치합니다(Docker.DockerCompose).'
    $wingetOut = & winget install --id Docker.DockerCompose -e --accept-source-agreements --accept-package-agreements 2>&1 | Out-String
    Write-Host $wingetOut.TrimEnd()
    if ($wingetOut -match 'already installed|이미 설치') {
        # 이미 설치된 상태다. 실패가 아니라 탐색 문제이므로 다시 찾는다.
        Info 'docker-compose가 이미 설치돼 있습니다. 설치 위치를 다시 탐색합니다.'
    }
    $Compose = Resolve-ComposeProvider
    if (-not $Compose) {
        Die 4 'compose 제공자를 준비하지 못했습니다. 새 PowerShell 창을 열어 저장소 폴더에서 "podman compose version" 이 동작하는지 확인하고, 안 되면 docker-compose/podman-compose를 직접 설치한 뒤 install.bat 를 다시 실행하세요.'
    }
}
function Test-ComposeIsPodmanCompose {
    # 'podman compose'(docker-compose 위임)가 아니라 podman-compose를
    # 직접 실행하는 경우. 이때만 --podman-path를 전달할 수 있다.
    return (($Compose[0] -match 'podman-compose') -or ($Compose -contains 'podman_compose'))
}
function Get-ComposeBaseArgs([string]$EnvFileOverride) {
    if (-not $EnvFileOverride) { $EnvFileOverride = $EnvFile }
    # 호출 직전마다 경로를 다시 확정해 서브프로세스 PATH에도 반영한다.
    Resolve-PodmanExe | Out-Null
    $base = @()
    if ($Compose.Count -gt 1) { $base += @($Compose[1..($Compose.Count - 1)]) }
    $base += @('-f', $ComposeFile)
    if ($script:DbHaEnabled) { $base += @('-f', 'deploy/compose/compose.ha.yaml') }
    if ($script:StorageChoice -eq 'server') { $base += @('-f', 'deploy/compose/compose.storage-server.yaml') }
    if ($script:NginxChoice -eq 'false') { $base += @('-f', 'deploy/compose/compose.no-nginx.yaml') }
    $base += @('--env-file', $EnvFileOverride)
    # podman-compose는 COMPOSE_PROFILES 환경변수를 읽지 않으므로 --profile로도 켠다.
    if ($env:COMPOSE_PROFILES) {
        foreach ($profile in ($env:COMPOSE_PROFILES -split ',')) {
            if ($profile) { $base += @('--profile', $profile) }
        }
    }
    if ((Test-ComposeIsPodmanCompose) -and $script:PodmanExe) {
        $base += @('--podman-path', $script:PodmanExe)
    }
    return $base
}
function Invoke-Compose {
    param([string[]]$ComposeArgs, [string]$EnvFileOverride)
    # Out-Host로 흘려보내지 않으면 명령 출력이 반환값에 섞인다.
    $baseArgs = @(Get-ComposeBaseArgs $EnvFileOverride)
    & $Compose[0] @baseArgs @ComposeArgs | Out-Host
    return $LASTEXITCODE
}
function Invoke-ComposeCapture {
    param([string[]]$ComposeArgs, [string]$EnvFileOverride)
    $baseArgs = @(Get-ComposeBaseArgs $EnvFileOverride)
    $out = & $Compose[0] @baseArgs @ComposeArgs 2>$null
    if ($LASTEXITCODE -ne 0) { return '' }
    return ("$out").Trim()
}

# ------------------------------------------- Docker API 파이프 검사·복구
function Test-DockerApiPipe {
    # 테스트/스텁 검증용: 파일 존재 여부로 파이프 상태를 흉내 낼 수 있다.
    if ($env:INSTALL_DOCKER_API_PIPE) {
        return (Test-Path $env:INSTALL_DOCKER_API_PIPE)
    }
    $pipeName = Get-PodmanMachineName
    try {
        $pipes = [System.IO.Directory]::GetFiles('\\.\pipe\')
        return ($pipes -contains "\\.\pipe\$pipeName")
    } catch {
        return $false
    }
}
function Wait-DockerApiPipe([int]$TimeoutSec) {
    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while (-not (Test-DockerApiPipe)) {
        if ((Get-Date) -ge $deadline) { return $false }
        Start-Sleep -Seconds 2
    }
    return $true
}
$script:DockerApiHint = '오류에 "failed to connect to the docker API" 또는 npipe가 보이면 Podman 머신의 Docker API 파이프(win-sshproxy)가 뜨지 않은 것입니다. 이 경우 compose 로그 명령도 같은 이유로 실패하므로, 컨테이너 로그는 podman logs <컨테이너 이름> 으로 확인하세요.'
function Stop-SunsetContainers {
    # 복구용 종료: SUNSET CMS 컨테이너만 멈춘다. 삭제가 아니므로
    # 볼륨·데이터는 그대로이고, 다른 프로젝트 컨테이너는 건드리지 않는다.
    # 실행 중인 컨테이너가 머신 종료/파이프 생성을 방해하는 경우를 제거한다.
    if (-not (Test-Cmd 'podman')) { return }
    $running = & podman ps --format '{{.Names}}' 2>$null
    foreach ($name in @($running | Where-Object { $_ -match '^sunset-cms[-_]' })) {
        Info "기존 SUNSET CMS 컨테이너 종료(복구용, 데이터 유지): $name"
        & podman stop -t 10 $name *> $null
    }
}
function Stop-WinSshProxyResidual {
    # 머신 종료 후에도 남은 win-sshproxy 프로세스가 파이프 이름을
    # 점유하면 다음 시작에서 파이프가 다시 뜨지 않을 수 있다.
    # 단, 다른 Podman 머신/사용자의 win-sshproxy까지 죽이지 않도록
    # 명령행에 이 머신 이름이 들어간 프로세스만 종료한다.
    $machineName = Get-PodmanMachineName
    $procs = @(Get-CimInstance Win32_Process -Filter "Name='win-sshproxy.exe'" -ErrorAction SilentlyContinue)
    foreach ($proc in $procs) {
        if ($proc.CommandLine -and $proc.CommandLine -like "*$machineName*") {
            Info "win-sshproxy 잔재 프로세스 종료: PID $($proc.ProcessId) (머신 $machineName)"
            Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
        } else {
            Warn "win-sshproxy 프로세스(PID $($proc.ProcessId))는 머신 $machineName 소속으로 확인되지 않아 종료하지 않습니다."
        }
    }
}
function Invoke-DockerApiRecovery([int]$WaitSec) {
    # 자동 복구 1회: SUNSET 컨테이너 종료 -> 머신 재시작 -> 파이프 재검사.
    Stop-SunsetContainers
    & podman machine stop | Out-Host
    Stop-WinSshProxyResidual
    & podman machine start | Out-Host
    return (Wait-DockerApiPipe $WaitSec)
}
function Get-PythonScriptsDirs {
    # pip --user 설치 시 실행 파일이 들어가는 사용자 Scripts 폴더 후보.
    $dirs = @()
    foreach ($py in @('py', 'python')) {
        if (-not (Test-Cmd $py)) { continue }
        $base = (& $py -m site --user-base 2>$null | Out-String).Trim()
        if ($base) { $dirs += (Join-Path $base 'Scripts') }
    }
    if ($env:APPDATA) {
        foreach ($dir in @(Get-ChildItem (Join-EnvPath $env:APPDATA 'Python') -Directory -ErrorAction SilentlyContinue)) {
            $dirs += (Join-Path $dir.FullName 'Scripts')
        }
    }
    return @($dirs | Select-Object -Unique)
}
function Add-PythonScriptsPaths {
    # Scripts 폴더가 PATH에 없을 수 있어 알려진 위치를 PATH에 보완한다.
    $sep = [System.IO.Path]::PathSeparator
    foreach ($scripts in (Get-PythonScriptsDirs)) {
        if ((Test-Path $scripts) -and (($env:PATH -split [regex]::Escape($sep)) -notcontains $scripts)) {
            $env:PATH = "$scripts$sep$env:PATH"
        }
    }
}
function Find-PodmanCompose {
    Refresh-Path
    Add-PythonScriptsPaths
    if (Test-Cmd 'podman-compose') { return @('podman-compose') }
    foreach ($scripts in (Get-PythonScriptsDirs)) {
        foreach ($exe in @('podman-compose.exe', 'podman-compose')) {
            $candidate = Join-Path $scripts $exe
            if (Test-Path $candidate) { return @($candidate) }
        }
    }
    # 실행 파일이 PATH에 없어도 모듈로 실행할 수 있으면 그 경로를 쓴다.
    foreach ($py in @('py', 'python')) {
        if (-not (Test-Cmd $py)) { continue }
        & $py -m podman_compose version *> $null
        if ($LASTEXITCODE -eq 0) { return @($py, '-m', 'podman_compose') }
    }
    return $null
}
function Install-PodmanCompose {
    # Docker API 파이프 복구가 실패했을 때의 자동 우회 설치.
    # 수동 조치를 반복시키지 않기 위해 스크립트가 직접 설치한다.
    # rootful 자동 전환은 하지 않는다: rootless/rootful은 볼륨 저장소가
    # 분리돼 기존 데이터에 접근할 수 없게 되고 보안 모델도 바뀐다.
    $found = Find-PodmanCompose
    if ($found) { return $found }
    $attempts = @()
    foreach ($py in @('py', 'python')) {
        if (Test-Cmd $py) {
            $attempts += , @($py, '-m', 'pip', 'install', '--user', 'podman-compose')
        }
    }
    foreach ($pip in @('pip', 'pip3')) {
        if (Test-Cmd $pip) {
            $attempts += , @($pip, 'install', '--user', 'podman-compose')
        }
    }
    if ($attempts.Count -eq 0 -and (Test-Cmd 'winget')) {
        # Python 자체가 없으면 winget으로 설치한 뒤 pip 경로를 다시 시도한다.
        Info 'podman-compose 자동 설치를 위해 winget으로 Python을 설치합니다(Python.Python.3.12).'
        & winget install --id Python.Python.3.12 -e --accept-source-agreements --accept-package-agreements | Out-Host
        Refresh-Path
        foreach ($py in @('py', 'python')) {
            if (Test-Cmd $py) {
                $attempts += , @($py, '-m', 'pip', 'install', '--user', 'podman-compose')
            }
        }
    }
    foreach ($attempt in $attempts) {
        Info "podman-compose 자동 설치 시도: $($attempt -join ' ')"
        & $attempt[0] @($attempt[1..($attempt.Count - 1)]) | Out-Host
        if ($LASTEXITCODE -ne 0) {
            # pip 모듈이 없는 Python이면 ensurepip 후 한 번 더 시도한다.
            if ($attempt[1] -eq '-m') {
                & $attempt[0] -m ensurepip --upgrade *> $null
                & $attempt[0] @($attempt[1..($attempt.Count - 1)]) | Out-Host
            }
        }
        if ($LASTEXITCODE -eq 0) {
            $found = Find-PodmanCompose
            if ($found) {
                Info 'podman-compose 자동 설치 완료'
                return $found
            }
            Warn 'podman-compose 설치는 됐지만 실행 경로를 찾지 못했습니다.'
        }
    }
    return $null
}
if ($DryRun) {
    Info '[dry-run] docker-compose 제공자면 Docker API 파이프 연결을 검사하고, 안 되면 기존 SUNSET CMS 컨테이너를 종료(데이터 유지)한 뒤 Podman 머신을 자동 재시작(stop/start)해 재검사합니다. 그래도 안 되면 한 번 더 시도하고, 최후에는 podman-compose를 자동 설치해 우회하고, 자동 설치까지 실패했을 때만 수동 조치 안내 후 중단합니다.'
} elseif ($script:ComposeUsesDockerApi) {
    $apiWaitSec = 60
    if ($env:INSTALL_DOCKER_API_WAIT_SEC) { $apiWaitSec = [int]$env:INSTALL_DOCKER_API_WAIT_SEC }
    if (Wait-DockerApiPipe ([Math]::Min(10, $apiWaitSec))) {
        Info 'Docker API 파이프 연결 확인'
    } else {
        Warn 'Docker API 파이프에 연결할 수 없습니다(win-sshproxy 미기동 추정). 기존 SUNSET CMS 컨테이너를 종료하고 Podman 머신을 재시작해 자동 복구합니다. 볼륨 데이터는 유지됩니다.'
        $recovered = Invoke-DockerApiRecovery $apiWaitSec
        if (-not $recovered) {
            Warn '첫 자동 복구로 파이프가 뜨지 않았습니다. 컨테이너 종료와 머신 재시작을 한 번 더 시도합니다.'
            $recovered = Invoke-DockerApiRecovery $apiWaitSec
        }
        if ($recovered) {
            Info '자동 복구 후 Docker API 파이프 연결 확인'
            & podman machine ssh 'sudo sysctl -w vm.max_map_count=262144' *> $null
        } else {
            # 파이프 복구 실패 시 수동 안내로 끝내지 않는다.
            # Docker API가 필요 없는 podman-compose를 자동 설치해 진행한다.
            Warn '자동 복구 후에도 Docker API 파이프가 없습니다. Docker API가 필요 없는 podman-compose를 자동 설치해 우회합니다.'
            $fallback = Install-PodmanCompose
            if ($fallback) {
                $Compose = @($fallback)
                $script:ComposeUsesDockerApi = $false
                # podman compose 경유 시에도 같은 제공자를 쓰게 지정한다.
                $env:PODMAN_COMPOSE_PROVIDER = $fallback[0]
                Info "podman-compose 제공자로 우회합니다: $($fallback -join ' ')"
            } else {
                Die 3 '기존 SUNSET CMS 컨테이너를 종료하고 Podman 머신을 두 번 재시작해도 Docker API 파이프(npipe:////./pipe/podman-machine-default)가 뜨지 않았고, podman-compose 자동 설치도 실패했습니다. 기존 데이터(볼륨·비밀값)는 삭제하지 않았습니다. 수동 조치: (1) Python 설치 후 "py -m pip install --user podman-compose" 실행, (2) 또는 Podman을 최신 버전으로 업데이트/재설치한 뒤 "podman machine stop" 후 "podman machine start" 출력에 win-sshproxy 실패가 없는지 확인, (3) 그 뒤 install.bat 를 다시 실행하세요.'
            }
        }
    }
}

# ----------------------------------------------------------- 기존 상태 감지
function Get-VolumeDesc($Base) {
    switch ($Base) {
        'postgres-data' { return 'PostgreSQL 데이터' }
        'redis-data'    { return 'Redis 데이터' }
        'es-data'       { return 'Elasticsearch 데이터' }
        'minio-data'    { return '파일 스토리지(Silo) 데이터' }
        'postgres-replica-data' { return 'PostgreSQL 복제본 데이터' }
        'cms-storage'   { return '물리 디렉토리 자산 스토리지' }
        default         { return '데이터' }
    }
}
function Get-ExistingVolumeNames {
    $names = @()
    if (-not (Test-Cmd 'podman')) { return $names }
    foreach ($base in $VolumeBases) {
        foreach ($name in @("sunset-cms_$base", "sunset-cms-$base")) {
            & podman volume exists $name *> $null
            if ($LASTEXITCODE -eq 0) { $names += $name }
        }
    }
    return $names
}
function Get-ExistingContainerNames {
    if (-not (Test-Cmd 'podman')) { return @() }
    $out = & podman ps -a --format '{{.Names}}' 2>$null
    return @($out | Where-Object { $_ -match '^sunset-cms[-_]' })
}
$ExistingItems = @()
foreach ($name in (Get-ExistingContainerNames)) {
    $ExistingItems += "컨테이너: $name"
}
foreach ($name in (Get-ExistingVolumeNames)) {
    $base = $name -replace '^sunset-cms[-_]', ''
    $ExistingItems += "볼륨: $name ($(Get-VolumeDesc $base))"
}
if (Test-Path $EnvFile) { $ExistingItems += "비밀값 파일: $EnvFile" }
if (Test-Path $AdminFile) { $ExistingItems += "최초 관리자 파일: $AdminFile" }
$HasExisting = $ExistingItems.Count -gt 0
function Write-ExistingItems {
    foreach ($item in $ExistingItems) { Info "- $item" }
}
if ($HasExisting) {
    Info '기존 SUNSET CMS 상태를 발견했습니다:'
    Write-ExistingItems
} else {
    Info '기존 SUNSET CMS 상태가 없습니다(최초 설치). Y/N과 무관하게 새로 생성합니다.'
}

# ------------------------------------------------- 빌드용 env (기존 값 보존)
# compose는 빌드/종료 시에도 필수 변수 보간을 요구한다. 기존 .env가
# 완전하면 그대로 쓰고, 없거나 비어 있으면 빌드 전용 임시 파일에
# 자리표시자 값을 넣어 쓴다. 비밀값은 이미지에 들어가지 않으므로 안전하고,
# 빌드가 실패해도 기존 .env와 볼륨 쌍은 깨지지 않는다.
$OldEnvText = Read-EnvText
$Preserved = [ordered]@{}
foreach ($key in $PreserveKeys) {
    $value = Get-EnvValue $OldEnvText $key
    if ($value -eq '') { continue }
    # 관리자 아이디는 새 .env와 빌드용 env에 그대로 기록되므로, 기록 전에
    # 서식을 검증한다. 잘못된 값(공백·따옴표·# 등)은 .env 파싱과 관리자
    # 확인을 깨뜨릴 수 있어, 기존 데이터를 건드리지 않고 중단한다.
    if (($key -eq 'CMS_BOOTSTRAP_ADMIN_USERID') -and ($value -notmatch '^[A-Za-z0-9._@-]{1,50}$')) {
        Die 5 "관리자 아이디(CMS_BOOTSTRAP_ADMIN_USERID) 서식이 올바르지 않습니다: $value (영문·숫자·.·_·@·- 만으로 1~50자). $EnvFile 의 값을 고친 뒤 다시 실행하세요. 기존 데이터는 삭제하지 않았습니다."
    }
    if (($NumericKeys -contains $key) -and ($value -notmatch '^\d+$')) {
        Warn "$key 값이 숫자가 아니라 보존하지 않습니다: $value"
        continue
    }
    $Preserved[$key] = $value
}
# ------------------------------------------- 검색 엔진·Redis·DB 이중화 선택
# 우선순위: 명령행 옵션/환경변수 > 기존 .env 보존값 > 대화형 질문 > 기본값
# (검색 Elasticsearch, Redis 사용, DB 단일).
# 설치 옵션 파일: 명령행·환경변수가 비어 있을 때의 기본 선택으로 읽는다.
$script:InstallOptions = @{}
$installOptionsPath = 'deploy/compose/install-options.env'
if (Test-Path $installOptionsPath) {
    foreach ($line in (Get-Content $installOptionsPath)) {
        if ($line -match '^([A-Z_]+)=(.*)$') { $script:InstallOptions[$Matches[1]] = $Matches[2].Trim() }
    }
}
function Get-InstallOption($key) {
    if ($script:InstallOptions.ContainsKey($key)) { return $script:InstallOptions[$key] }
    return ''
}
if (-not $script:ResetDataOpt) { $script:ResetDataOpt = Get-InstallOption 'CMS_RESET_EXISTING_DATA' }
switch (("$($script:ResetDataOpt)").Trim().ToUpper()) {
    '' { $script:ResetData = '' }
    'Y' { $script:ResetData = 'Y' }
    'YES' { $script:ResetData = 'Y' }
    'TRUE' { $script:ResetData = 'Y' }
    '1' { $script:ResetData = 'Y' }
    'N' { $script:ResetData = 'N' }
    'NO' { $script:ResetData = 'N' }
    'FALSE' { $script:ResetData = 'N' }
    '0' { $script:ResetData = 'N' }
    default { Die 2 "CMS_RESET_EXISTING_DATA 값이 올바르지 않습니다: $($script:ResetDataOpt) (Y 또는 N)" }
}
# 지정이 없으면 대화형에서 Y/N을 묻고(기본 N), 비대화형이면 N으로 동작한다.
if (-not $script:ResetData) {
    if ($HasExisting -and -not $DryRun -and [Environment]::UserInteractive -and -not [Console]::IsInputRedirected) {
        Write-Host "`n기존 데이터를 지우고 전체 설치하시겠습니까?"
        Write-Host '  Y = 위 항목을 모두 삭제하고 전체 설치 (복구 불가)'
        Write-Host '  N = 기존 데이터 유지, 갱신된 소스만 빌드·배포 (기본값)'
        $script:ResetData = Read-YesNo 'N'
    } else {
        $script:ResetData = 'N'
    }
}
if ($HasExisting -and $script:ResetData -eq 'Y') {
    Info '기존 데이터 처리: Y (모두 삭제하고 전체 설치)'
} elseif ($HasExisting) {
    Info '기존 데이터 처리: N (유지하고 갱신된 소스만 빌드·배포, 없는 것만 생성)'
}
if (-not $SearchEngine -and -not $env:CMS_SEARCH_ENGINE) { $SearchEngine = Get-InstallOption 'CMS_SEARCH_ENGINE' }
if (-not $env:CMS_REDIS_ENABLED -and -not $NoRedis) { $env:CMS_REDIS_ENABLED = Get-InstallOption 'CMS_REDIS_ENABLED' }
if (-not $Storage -and -not $env:CMS_STORAGE_TYPE) { $Storage = Get-InstallOption 'CMS_STORAGE_TYPE' }
if (-not $env:CMS_NGINX_ENABLED -and -not $NoNginx) { $env:CMS_NGINX_ENABLED = Get-InstallOption 'CMS_NGINX_ENABLED' }
if (-not $env:CMS_DB_HA_ENABLED -and -not $DbHa) { $env:CMS_DB_HA_ENABLED = Get-InstallOption 'CMS_DB_HA_ENABLED' }
# 브랜드 빈 값 지정(지우기)을 미지정과 구분한다:
# 명령행 바인딩 > 환경변수 존재 > 설치 옵션 파일 키 존재 순으로 본다.
$script:ScriptBoundParameters = $PSBoundParameters
function Resolve-BrandChoice($ParamName, $ParamValue, $EnvName) {
    if ($script:ScriptBoundParameters.ContainsKey($ParamName)) {
        return @{ Specified = $true; Value = "$ParamValue" }
    }
    if (Test-Path "Env:$EnvName") {
        return @{ Specified = $true; Value = [Environment]::GetEnvironmentVariable($EnvName) }
    }
    if ($script:InstallOptions.ContainsKey($EnvName)) {
        return @{ Specified = $true; Value = $script:InstallOptions[$EnvName] }
    }
    return @{ Specified = $false; Value = '' }
}
$script:BrandNameSel = Resolve-BrandChoice 'BrandName' $BrandName 'CMS_BRAND_NAME'
$script:BrandLogoSel = Resolve-BrandChoice 'BrandLogo' $BrandLogo 'CMS_BRAND_LOGO_URL'
$script:BrandFaviconSel = Resolve-BrandChoice 'BrandFavicon' $BrandFavicon 'CMS_BRAND_FAVICON_URL'
foreach ($sel in @($script:BrandNameSel, $script:BrandLogoSel, $script:BrandFaviconSel)) {
    if ($sel.Value -match "[`r`n]") { Die 2 '브랜딩 값에 줄바꿈을 넣을 수 없습니다.' }
}
$script:BrandNameChoice = $script:BrandNameSel.Value
$script:BrandLogoChoice = $script:BrandLogoSel.Value
$script:BrandFaviconChoice = $script:BrandFaviconSel.Value
$script:SearchEngineChoice = $SearchEngine
if (-not $script:SearchEngineChoice) { $script:SearchEngineChoice = $env:CMS_SEARCH_ENGINE }
if (-not $script:SearchEngineChoice -and $Preserved.Contains('CMS_SEARCH_ENGINE')) {
    $script:SearchEngineChoice = $Preserved['CMS_SEARCH_ENGINE']
}
$script:RedisChoice = ''
if ($Redis) { $script:RedisChoice = 'true' }
if ($NoRedis) { $script:RedisChoice = 'false' }
if (-not $script:RedisChoice) { $script:RedisChoice = $env:CMS_REDIS_ENABLED }
if (-not $script:RedisChoice -and $Preserved.Contains('CMS_REDIS_ENABLED')) {
    $script:RedisChoice = $Preserved['CMS_REDIS_ENABLED']
}
$script:DbHaChoice = ''
if ($DbHa) { $script:DbHaChoice = 'true' }
if ($NoDbHa) { $script:DbHaChoice = 'false' }
if (-not $script:DbHaChoice) { $script:DbHaChoice = $env:CMS_DB_HA_ENABLED }
if (-not $script:DbHaChoice -and $Preserved.Contains('CMS_DB_HA_ENABLED')) {
    $script:DbHaChoice = $Preserved['CMS_DB_HA_ENABLED']
}
$script:StorageChoice = $Storage
if (-not $script:StorageChoice) { $script:StorageChoice = $env:CMS_STORAGE_TYPE }
if (-not $script:StorageChoice -and $Preserved.Contains('CMS_STORAGE_TYPE')) {
    $script:StorageChoice = $Preserved['CMS_STORAGE_TYPE']
}
$script:NginxChoice = ''
if ($Nginx) { $script:NginxChoice = 'true' }
if ($NoNginx) { $script:NginxChoice = 'false' }
if (-not $script:NginxChoice) { $script:NginxChoice = $env:CMS_NGINX_ENABLED }
if (-not $script:NginxChoice -and $Preserved.Contains('CMS_NGINX_ENABLED')) {
    $script:NginxChoice = $Preserved['CMS_NGINX_ENABLED']
}
if (-not $DryRun -and -not $Yes -and [Environment]::UserInteractive -and -not [Console]::IsInputRedirected) {
    if (-not $script:SearchEngineChoice) {
        Write-Host ''; Write-Host '[설정] 검색 방식'; Write-Host '  1  Elasticsearch [기본값·권장]'; Write-Host '  2  PostgreSQL (가볍게 시작)'
        if ((Read-Choice12) -eq '2') { $script:SearchEngineChoice = 'postgres' } else { $script:SearchEngineChoice = 'elasticsearch' }
    }
    if (-not $script:RedisChoice) {
        Write-Host ''; Write-Host '[설정] Redis 캐시'; Write-Host '  Y  사용 [기본값·권장]'; Write-Host '  N  사용 안 함'
        if ((Read-YesNo 'Y') -eq 'N') { $script:RedisChoice = 'false' } else { $script:RedisChoice = 'true' }
    }
    if (-not $script:StorageChoice) {
        Write-Host ''; Write-Host '[설정] 이미지·첨부 파일 저장 위치'; Write-Host '  1  S3 호환 스토리지 [기본값·권장]'; Write-Host '  2  서버 폴더'
        if ((Read-Choice12) -eq '2') { $script:StorageChoice = 'server' } else { $script:StorageChoice = 'cloud' }
    }
    if (-not $script:NginxChoice) {
        Write-Host ''; Write-Host '[설정] 공개 사이트 앞단 nginx'; Write-Host '  Y  사용 [기본값·권장]'; Write-Host '  N  사용 안 함'
        if ((Read-YesNo 'Y') -eq 'N') { $script:NginxChoice = 'false' } else { $script:NginxChoice = 'true' }
    }
    if (-not $script:DbHaChoice) {
        Write-Host ''; Write-Host '[설정] 데이터베이스 이중화'; Write-Host '  N  단일 데이터베이스 [기본값]'; Write-Host '  Y  이중화 (대용량 사이트용)'
        if ((Read-YesNo 'N') -eq 'Y') { $script:DbHaChoice = 'true' } else { $script:DbHaChoice = 'false' }
    }
}
switch (("$($script:SearchEngineChoice)").ToLower()) {
    '' { $script:SearchEngineChoice = 'elasticsearch' }
    'elasticsearch' { }
    'es' { $script:SearchEngineChoice = 'elasticsearch' }
    'postgres' { }
    'postgresql' { $script:SearchEngineChoice = 'postgres' }
    default { Die 2 "검색 엔진 값이 올바르지 않습니다: $($script:SearchEngineChoice) (elasticsearch 또는 postgres)" }
}
switch (("$($script:RedisChoice)").ToLower()) {
    '' { $script:RedisChoice = 'true' }
    'true' { }
    '1' { $script:RedisChoice = 'true' }
    'yes' { $script:RedisChoice = 'true' }
    'false' { }
    '0' { $script:RedisChoice = 'false' }
    'no' { $script:RedisChoice = 'false' }
    default { Die 2 "Redis 사용 여부 값이 올바르지 않습니다: $($script:RedisChoice) (true 또는 false)" }
}
switch (("$($script:DbHaChoice)").ToLower()) {
    '' { $script:DbHaChoice = 'false' }
    'true' { }
    '1' { $script:DbHaChoice = 'true' }
    'yes' { $script:DbHaChoice = 'true' }
    'false' { }
    '0' { $script:DbHaChoice = 'false' }
    'no' { $script:DbHaChoice = 'false' }
    default { Die 2 "DB 이중화 여부 값이 올바르지 않습니다: $($script:DbHaChoice) (true 또는 false)" }
}
switch (("$($script:StorageChoice)").ToLower()) {
    '' { $script:StorageChoice = 'cloud' }
    'cloud' { }
    's3' { $script:StorageChoice = 'cloud' }
    'server' { }
    'directory' { $script:StorageChoice = 'server' }
    default { Die 2 "스토리지 값이 올바르지 않습니다: $($script:StorageChoice) (cloud 또는 server)" }
}
switch (("$($script:NginxChoice)").ToLower()) {
    '' { $script:NginxChoice = 'true' }
    'true' { }
    '1' { $script:NginxChoice = 'true' }
    'yes' { $script:NginxChoice = 'true' }
    'false' { }
    '0' { $script:NginxChoice = 'false' }
    'no' { $script:NginxChoice = 'false' }
    default { Die 2 "nginx 사용 여부 값이 올바르지 않습니다: $($script:NginxChoice) (true 또는 false)" }
}
$script:DbHaEnabled = ($script:DbHaChoice -eq 'true')
$profiles = @()
if ($script:RedisChoice -eq 'true') { $profiles += 'redis' }
if ($script:SearchEngineChoice -eq 'elasticsearch') { $profiles += 'search' }
if ($script:StorageChoice -eq 'cloud') { $profiles += 'storage' }
if ($script:NginxChoice -eq 'true') { $profiles += 'nginx' }
$env:COMPOSE_PROFILES = ($profiles -join ',')
$Preserved['CMS_SEARCH_ENGINE'] = $script:SearchEngineChoice
$Preserved['CMS_REDIS_ENABLED'] = $script:RedisChoice
$Preserved['CMS_DB_HA_ENABLED'] = $script:DbHaChoice
if ($script:BrandNameSel.Specified) {
    $Preserved['CMS_BRAND_NAME'] = $script:BrandNameChoice
} elseif (-not $Preserved.Contains('CMS_BRAND_NAME') -or -not $Preserved['CMS_BRAND_NAME']) {
    $Preserved['CMS_BRAND_NAME'] = 'SUNSET CMS'
    $script:BrandNameChoice = 'SUNSET CMS'
} else {
    $script:BrandNameChoice = $Preserved['CMS_BRAND_NAME']
}
if ($script:BrandLogoSel.Specified) { $Preserved['CMS_BRAND_LOGO_URL'] = $script:BrandLogoChoice }
if ($script:BrandFaviconSel.Specified) { $Preserved['CMS_BRAND_FAVICON_URL'] = $script:BrandFaviconChoice }
Info "브랜딩: $(if ($Preserved['CMS_BRAND_NAME']) { $Preserved['CMS_BRAND_NAME'] } else { 'SUNSET CMS(기본)' }) (공개 화면 헤더·푸터·제목·파비콘에만 적용)"
$Preserved['CMS_STORAGE_TYPE'] = $script:StorageChoice
$Preserved['CMS_NGINX_ENABLED'] = $script:NginxChoice
$Preserved['COMPOSE_PROFILES'] = $env:COMPOSE_PROFILES
Info "설치 구성: 검색 엔진=$($script:SearchEngineChoice), Redis=$($script:RedisChoice), 스토리지=$($script:StorageChoice), nginx=$($script:NginxChoice), DB 이중화=$($script:DbHaChoice) (compose 프로파일: $(if ($env:COMPOSE_PROFILES) { $env:COMPOSE_PROFILES } else { '없음' }))"
if ($script:SearchEngineChoice -eq 'postgres') {
    Info 'Elasticsearch 컨테이너를 띄우지 않고 PostgreSQL 직접 검색으로 동작합니다.'
}
if ($script:RedisChoice -eq 'false') {
    Info 'Redis 컨테이너를 띄우지 않고 캐시 없이 동작합니다(세션은 DB 저장).'
}
if ($script:StorageChoice -eq 'server') {
    Info 'Silo 컨테이너를 띄우지 않고 공유 볼륨의 물리 디렉토리를 자산 저장소로 씁니다.'
}
if ($script:NginxChoice -eq 'false') {
    Info 'nginx 컨테이너를 띄우지 않고 fe-publish가 공개 포트를 직접 받습니다.'
}
$EnvComplete = (Test-Path $EnvFile)
if ($EnvComplete) {
    foreach ($key in $RequiredKeys) {
        if ((Get-EnvValue $OldEnvText $key) -eq '') { $EnvComplete = $false }
    }
}
$BuildEnvFile = $EnvFile
if (-not $EnvComplete) {
    if ($DryRun) {
        Info "[dry-run] 기존 $EnvFile 가 없거나 비어 있어 빌드 전용 임시 env(자리표시자 값)를 사용합니다."
    } else {
        $script:BuildEnvTmp = Join-Path ([System.IO.Path]::GetTempPath()) ("sunset-cms-install-" + [System.IO.Path]::GetRandomFileName() + ".env")
        $tmpLines = @()
        foreach ($key in $RequiredKeys) { $tmpLines += "$key=install-build-placeholder" }
        foreach ($key in $Preserved.Keys) { $tmpLines += "$key=$(Format-EnvValue $Preserved[$key])" }
        try {
            Write-Utf8NoBom $script:BuildEnvTmp (($tmpLines -join "`n") + "`n")
        } catch {
            Die 5 "빌드용 임시 env 파일을 쓰지 못했습니다: $($_.Exception.Message)"
        }
        $BuildEnvFile = $script:BuildEnvTmp
    }
}

# ------------------------------------------------------------ 이미지 빌드
Step '5/10 사전점검 (디스크·메모리·포트)'
try {
    $drive = Get-PSDrive -Name (Split-Path -Qualifier (Get-Location).Path).TrimEnd(':') -ErrorAction Stop
    if ($drive.Free -lt 10GB) {
        Die 6 "디스크 여유 공간이 10GB 미만입니다. 공간을 확보한 뒤 다시 실행하세요. 기존 데이터는 삭제하지 않았습니다."
    }
} catch { if ($_.Exception.Message -match '10GB') { throw } }
try {
    $totalMem = (Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory
    if ($script:SearchEngineChoice -eq 'elasticsearch' -and $totalMem -lt 8GB) { Warn 'PC 메모리가 8GB 미만입니다. Elasticsearch 포함 스택이 느리거나 기동에 실패할 수 있습니다. 가벼운 설치는 -SearchEngine postgres 를 쓰세요.' }
} catch { }
foreach ($checkPort in @(3000, 3001, 8081, 8082)) {
    try {
        $listening = Get-NetTCPConnection -State Listen -LocalPort $checkPort -ErrorAction Stop
        if ($listening) { Warn "포트 $checkPort 가 이미 사용 중입니다. 기존 SUNSET CMS가 아니면 기동이 실패할 수 있습니다." }
    } catch { }
}
Step '6/10 이미지 빌드 (기존 데이터는 아직 삭제하지 않습니다)'
$serviceList = @('postgres')
if ($script:RedisChoice -eq 'true') { $serviceList += 'redis' }
if ($script:SearchEngineChoice -eq 'elasticsearch') { $serviceList += 'elasticsearch' }
if ($script:DbHaEnabled) { $serviceList += @('postgres-replica', 'db-proxy') }
if ($script:StorageChoice -eq 'cloud') { $serviceList += 'minio(Silo)' }
$serviceList += @('api-author', 'api-publish', 'worker', 'fe-author', 'fe-publish')
if ($script:NginxChoice -eq 'true') { $serviceList += 'publish-proxy(nginx)' }
Info "서비스: $($serviceList -join ', ')"
# 이미지 빌드는 compose 제공자에 맡기지 않고 podman build로 직접 한다.
# podman-compose 일부 버전은 compose.yaml의 build.dockerfile 경로를
# 해석하지 못해 "no Containerfile or Dockerfile specified"로 실패한다.
$ImageTag = 'latest'
if ($Preserved.Contains('IMAGE_TAG') -and $Preserved['IMAGE_TAG']) { $ImageTag = $Preserved['IMAGE_TAG'] }
$BuildSpecs = @(
    @{ File = 'deploy/container/Containerfile.backend'; Tag = "localhost/sunset-cms-api-author:$ImageTag"; Args = @('MODULE=cms-api-author', 'PORT=8081') },
    @{ File = 'deploy/container/Containerfile.backend'; Tag = "localhost/sunset-cms-api-publish:$ImageTag"; Args = @('MODULE=cms-api-publish', 'PORT=8082') },
    @{ File = 'deploy/container/Containerfile.backend'; Tag = "localhost/sunset-cms-worker:$ImageTag"; Args = @('MODULE=cms-worker', 'PORT=8093') },
    @{ File = 'deploy/container/Containerfile.frontend'; Tag = "localhost/sunset-cms-fe-author:$ImageTag"; Args = @('APP=cms-author', 'PORT=3001') },
    @{ File = 'deploy/container/Containerfile.frontend'; Tag = "localhost/sunset-cms-fe-publish:$ImageTag"; Args = @('APP=cms-publish', 'PORT=3000') },
    @{ File = 'deploy/container/Containerfile.nginx'; Tag = "localhost/sunset-cms-publish-proxy:$ImageTag"; Args = @() }
)
if ($DryRun) {
    foreach ($spec in $BuildSpecs) {
        Info "[dry-run] podman build -f $($spec.File) -t $($spec.Tag) ."
    }
    $pullServices = @('postgres')
    if ($script:StorageChoice -eq 'cloud') { $pullServices += 'minio' }
    if ($script:RedisChoice -eq 'true') { $pullServices += 'redis' }
    if ($script:SearchEngineChoice -eq 'elasticsearch') { $pullServices += 'elasticsearch' }
    if ($script:DbHaEnabled) { $pullServices += @('postgres-replica', 'db-proxy') }
    Info "[dry-run] $($Compose -join ' ') -f $ComposeFile --env-file $BuildEnvFile pull $($pullServices -join ' ')"
} else {
    foreach ($spec in $BuildSpecs) {
        Info "이미지 빌드: $($spec.Tag)"
        $buildArgs = @('build', '-f', $spec.File, '-t', $spec.Tag)
        foreach ($a in $spec.Args) { $buildArgs += @('--build-arg', $a) }
        $buildArgs += '.'
        & podman @buildArgs | Out-Host
        if ($LASTEXITCODE -ne 0) {
            Die 6 "이미지 빌드에 실패했습니다($($spec.Tag), 종료 코드 $LASTEXITCODE). 기존 데이터는 삭제하지 않았습니다. 위 오류를 확인하고 다시 실행하세요."
        }
    }
    $pullServices = @('postgres')
    if ($script:StorageChoice -eq 'cloud') { $pullServices += 'minio' }
    if ($script:RedisChoice -eq 'true') { $pullServices += 'redis' }
    if ($script:SearchEngineChoice -eq 'elasticsearch') { $pullServices += 'elasticsearch' }
    if ($script:DbHaEnabled) { $pullServices += @('postgres-replica', 'db-proxy') }
    $code = Invoke-Compose (@('pull') + $pullServices) $BuildEnvFile
    if ($code -ne 0) {
        Die 6 "인프라 이미지 준비(pull)에 실패했습니다(종료 코드 $code). 기존 데이터는 삭제하지 않았습니다. 네트워크를 확인하고 다시 실행하세요."
    }
}

# ---------------------------------------------------------- 기존 데이터 처리
Step "7/10 기존 데이터 처리 (선택: $($script:ResetData))"
if (-not $HasExisting) {
    Info '기존 데이터가 없습니다. Y/N과 무관하게 새로 생성합니다.'
} elseif ($script:ResetData -eq 'N') {
    if ($DryRun) {
        Info '[dry-run] N: 기존 데이터를 유지합니다. 삭제 계획 없음:'
        Write-ExistingItems
        Info '[dry-run] 갱신된 소스 이미지를 빌드해 배포하고, 없는 것만 생성합니다.'
        Info "[dry-run] $EnvFile 가 없거나 비어 있는 키만 새로 채우고, 기존 비밀값은 유지합니다."
    } else {
        Info 'N: 기존 데이터를 유지하고 갱신된 소스만 배포합니다:'
        Write-ExistingItems
    }
} elseif ($DryRun) {
    Info '[dry-run] Y: 삭제 계획(실제로는 아무것도 지우지 않음):'
    Write-ExistingItems
    Info "[dry-run] $($Compose -join ' ') -f $ComposeFile down -v --remove-orphans 로 컨테이너·볼륨 삭제"
    Info '[dry-run] 남은 컨테이너/볼륨이 있으면 개별 삭제하고, 그래도 남으면 새 비밀값 생성 전에 중단'
    Info "[dry-run] $EnvFile 와 $AdminFile 삭제 후 비밀값 전부 재생성"
    if ($Preserved.Count -gt 0) {
        Info "[dry-run] 보존되는 설정: $($Preserved.Keys -join ' ')"
    }
} else {
    Info 'Y: 아래 항목을 모두 삭제하고 전체 설치합니다:'
    Write-ExistingItems
    $code = Invoke-Compose @('down', '-v', '--remove-orphans') $BuildEnvFile
    if ($code -ne 0) {
        Die 10 "기존 스택 종료와 볼륨 삭제(down -v)에 실패했습니다(종료 코드 $code). $EnvFile 는 아직 삭제하지 않았습니다. 상태 확인: 새 PowerShell 창을 열어 저장소 폴더로 이동한 뒤 $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile ps 와 podman volume ls 를 실행하세요. 문제를 고친 뒤 다시 실행하세요."
    }
    # down -v 후에도 남은 프로젝트 컨테이너/볼륨은 개별 삭제한다.
    foreach ($name in (Get-ExistingContainerNames)) {
        Info "남은 컨테이너 삭제: $name"
        & podman rm -f $name *> $null
    }
    foreach ($name in (Get-ExistingVolumeNames)) {
        Info "남은 볼륨 삭제: $name"
        & podman volume rm $name *> $null
    }
    $remainingContainers = @(Get-ExistingContainerNames)
    $remainingVolumes = @(Get-ExistingVolumeNames)
    if ($remainingContainers.Count -gt 0 -or $remainingVolumes.Count -gt 0) {
        if ($remainingContainers.Count -gt 0) { Warn "삭제되지 않은 컨테이너: $($remainingContainers -join ' ')" }
        if ($remainingVolumes.Count -gt 0) { Warn "삭제되지 않은 볼륨: $($remainingVolumes -join ' ')" }
        Die 10 "기존 컨테이너/볼륨이 남아 있어 새 비밀값을 만들지 않고 중단합니다. $EnvFile 는 삭제하지 않았습니다. 수동 삭제 후 다시 실행하세요: podman rm -f <컨테이너> / podman volume rm <볼륨>"
    }
    Remove-Item $EnvFile -Force -ErrorAction SilentlyContinue
    Remove-Item $AdminFile -Force -ErrorAction SilentlyContinue
    if ((Test-Path $EnvFile) -or (Test-Path $AdminFile)) {
        Die 10 "$EnvFile 또는 $AdminFile 를 삭제하지 못했습니다. 폴더 쓰기 권한을 확인하고 다시 실행하세요."
    }
    Info '기존 컨테이너·볼륨·비밀값 파일을 모두 삭제했습니다.'
    if ($Preserved.Count -gt 0) {
        Info "보존되는 설정: $($Preserved.Keys -join ' ')"
    }
}
if ($script:BuildEnvTmp -and (Test-Path $script:BuildEnvTmp)) {
    Remove-Item $script:BuildEnvTmp -Force -ErrorAction SilentlyContinue
    $script:BuildEnvTmp = ''
}

# ------------------------------------------------------------- 비밀값 / .env
Step "8/10 비밀값과 $EnvFile 준비 (Y=전부 재생성, N=기존 유지·없는 것만 생성)"
if (Test-Path '.gitignore') {
    $gi = Get-Content '.gitignore' -Raw
    if ($gi -notmatch '(?m)^\.env\*\r?$' -and $gi -notmatch '(?m)^deploy/compose/\.env\r?$') {
        Warn '.gitignore에 .env 차단 규칙이 없어 추가합니다.'
        if (-not $DryRun) { Add-Content '.gitignore' "`n# install generated secrets`n.env*`n!.env.example`n!**/.env.example" }
    }
    if ($gi -notmatch '(?m)^deploy/compose/initial-admin\.txt\r?$') {
        if (-not $DryRun) { Add-Content '.gitignore' 'deploy/compose/initial-admin.txt' }
    }
}

function New-HexSecret([int]$Bytes) {
    $buf = New-Object byte[] $Bytes
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($buf)
    $rng.Dispose()
    return -join ($buf | ForEach-Object { $_.ToString('x2') })
}
function New-AdminPassword {
    # 비밀번호 정책(12자 이상, 대/소문자·숫자·특수문자 포함) 충족 20자.
    # 특수문자는 .env 파싱에 안전한 '!'만 쓴다.
    $upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
    $lower = 'abcdefghijkmnpqrstuvwxyz'
    $digit = '23456789'
    $all = $upper + $lower + $digit
    $buf = New-Object byte[] 19
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($buf)
    $rng.Dispose()
    $pw = [string]$upper[$buf[0] % $upper.Length] + $lower[$buf[1] % $lower.Length] +
          $digit[$buf[2] % $digit.Length] + '!'
    for ($i = 3; $i -lt 19; $i++) { $pw += $all[$buf[$i] % $all.Length] }
    return $pw
}
function Get-PortOf($Key, $Default) {
    if ($Preserved.Contains($Key)) { return $Preserved[$Key] }
    return $Default
}

$NewAdminPassword = ''
$NewTestAccountPassword = ''
$AdminUserid = 'admin'
if ($Preserved.Contains('CMS_BOOTSTRAP_ADMIN_USERID')) {
    $AdminUserid = $Preserved['CMS_BOOTSTRAP_ADMIN_USERID']
}
$FeAuthorPort = Get-PortOf 'FE_AUTHOR_PORT' '3001'
$FePublishPort = Get-PortOf 'FE_PUBLISH_PORT' '3000'
$ApiAuthorPort = Get-PortOf 'API_AUTHOR_PORT' '8081'
$ApiPublishPort = Get-PortOf 'API_PUBLISH_PORT' '8082'
$WorkerPort = Get-PortOf 'WORKER_PORT' '8093'
# N(유지 배포)인데 기존 .env가 있으면 비밀값을 유지하고, 선택한 설치
# 구성 키만 갱신하며, 비어 있는 필수 키와 관리자 파일만 새로 만든다.
$KeepSecrets = ($script:ResetData -eq 'N' -and (Test-Path $EnvFile))
if ($DryRun) {
    if ($KeepSecrets) {
        Info "[dry-run] N: 기존 $EnvFile 비밀값을 유지하고 설치 구성 키만 갱신합니다."
        Info "[dry-run] 비어 있는 필수 키와 $AdminFile 가 없으면 그 부분만 새로 생성합니다."
    } else {
        Info "[dry-run] $EnvFile 를 새로 만들고 비밀값 11키를 전부 자동 생성합니다."
        Info "[dry-run] 최초 관리자 비밀번호도 새로 생성해 1회 표시하고 $AdminFile 에 저장합니다."
    }
} elseif ($KeepSecrets) {
    $envText = Read-EnvText
    foreach ($key in @('CMS_SEARCH_ENGINE', 'CMS_REDIS_ENABLED', 'CMS_DB_HA_ENABLED', 'CMS_STORAGE_TYPE', 'CMS_NGINX_ENABLED', 'CMS_BRAND_NAME', 'CMS_BRAND_LOGO_URL', 'CMS_BRAND_FAVICON_URL', 'COMPOSE_PROFILES')) {
        if (-not $Preserved.Contains($key)) { continue }
        # 빈 값도 기록한다(COMPOSE_PROFILES=, 브랜드 지우기).
        $value = Format-EnvValue $Preserved[$key]
        if ($value -match "[`r`n]") { Die 5 "$key 값에 줄바꿈이 있어 .env에 기록할 수 없습니다." }
        if ($envText -match "(?m)^$key=.*$") {
            # -replace 교체 문자열에서 $&/$$/$1 등은 특수 패턴이다.
            # 브랜드명 등의 $를 리터럴로 남기려면 $$로 이스케이프한다.
            $escapedValue = $value.Replace('$', '$$')
            $envText = $envText -replace "(?m)^$key=.*$", "$key=$escapedValue"
        } else {
            if ($envText -and -not $envText.EndsWith("`n")) { $envText += "`n" }
            $envText += "$key=$value`n"
        }
    }
    foreach ($pair in @(@('SPRING_PROFILES_ACTIVE', 'local'), @('CMS_TEST_ACCOUNTS_ENABLED', 'true'), @('POSTGRES_USER', 'cms_user'), @('CMS_BOOTSTRAP_ADMIN_USERID', $AdminUserid))) {
        if ((Get-EnvValue $envText $pair[0]) -eq '') {
            if ($envText -and -not $envText.EndsWith("`n")) { $envText += "`n" }
            $envText += "$($pair[0])=$($pair[1])`n"
        }
    }
    foreach ($key in $RequiredKeys) {
        if ((Get-EnvValue $envText $key) -ne '') { continue }
        if ($key -eq 'MINIO_ROOT_USER') { $value = 'sunsetadmin' }
        elseif ($key -eq 'CMS_BOOTSTRAP_ADMIN_PASSWORD' -or $key -eq 'CMS_TEST_ACCOUNT_PASSWORD') { $value = New-AdminPassword }
        else { $value = New-HexSecret 32 }
        if ($envText -and -not $envText.EndsWith("`n")) { $envText += "`n" }
        $envText += "$key=$value`n"
        Warn "$key 가 비어 있어 새로 생성했습니다. 기존 볼륨이 있으면 해당 서비스 비밀번호와 다를 수 있습니다."
    }
    try {
        Write-Utf8NoBom $EnvFile $envText
        Restrict-FileAcl $EnvFile
    } catch {
        Die 5 "$EnvFile 를 쓰지 못했습니다: $($_.Exception.Message) 폴더 쓰기 권한을 확인하세요."
    }
    $NewAdminPassword = Get-EnvValue $envText 'CMS_BOOTSTRAP_ADMIN_PASSWORD'
    $NewTestAccountPassword = Get-EnvValue $envText 'CMS_TEST_ACCOUNT_PASSWORD'
    if (-not (Test-Path $AdminFile)) {
        $adminText = @(
            'SUNSET CMS 최초 관리자 계정 (install 유지 배포에서 재생성)'
            "관리자 포털: http://localhost:$FeAuthorPort"
            "공개 사이트: http://localhost:$FePublishPort"
            "아이디: $AdminUserid"
            "비밀번호: $NewAdminPassword"
            '주의: 기존 DB의 관리자 비밀번호를 이미 바꿨다면 위 값은 최초 비밀번호입니다.'
            ''
            '권한별 테스트 계정 (로컬 설치 전용, 공통 비밀번호)'
            '아이디: test-super-admin(SUPER_ADMIN) test-editor(EDITOR) test-reviewer(REVIEWER)'
            '        test-author(AUTHOR) test-viewer(VIEWER)'
            "비밀번호: $NewTestAccountPassword"
        ) -join "`n"
        try {
            Write-Utf8NoBom $AdminFile ($adminText + "`n")
            Restrict-FileAcl $AdminFile
        } catch {
            Die 5 "$AdminFile 를 쓰지 못했습니다: $($_.Exception.Message)"
        }
        Info "$AdminFile 가 없어 기존 .env 값으로 새로 만들었습니다."
    } else {
        Info "기존 $EnvFile 와 $AdminFile 를 유지합니다."
    }
} else {
    $envLines = @('# SUNSET CMS install 자동 생성 파일. 커밋 금지, 외부 공유 금지.')
    foreach ($key in $PreserveKeys) {
        if ($Preserved.Contains($key)) { $envLines += "$key=$(Format-EnvValue $Preserved[$key])" }
    }
    if (-not $Preserved.Contains('POSTGRES_USER')) { $envLines += 'POSTGRES_USER=cms_user' }
    if (-not $Preserved.Contains('CMS_BOOTSTRAP_ADMIN_USERID')) { $envLines += 'CMS_BOOTSTRAP_ADMIN_USERID=admin' }
    # install은 로컬 설치용이다. compose 기본값(prod)과 무관하게 명시한다.
    $envLines += 'SPRING_PROFILES_ACTIVE=local'
    # 권한별 테스트 계정: 로컬 설치에서만 켠다(운영 기본값은 비활성).
    $envLines += 'CMS_TEST_ACCOUNTS_ENABLED=true'
    foreach ($key in $RequiredKeys) {
        if ($key -eq 'MINIO_ROOT_USER') {
            $value = 'sunsetadmin'
        } elseif ($key -eq 'CMS_BOOTSTRAP_ADMIN_PASSWORD') {
            $value = New-AdminPassword
            $NewAdminPassword = $value
        } elseif ($key -eq 'CMS_TEST_ACCOUNT_PASSWORD') {
            $value = New-AdminPassword
            $NewTestAccountPassword = $value
        } else {
            $value = New-HexSecret 32
        }
        $envLines += "$key=$value"
        Info "$key 자동 생성"
    }
    try {
        Write-Utf8NoBom $EnvFile (($envLines -join "`n") + "`n")
    } catch {
        Die 5 "$EnvFile 를 쓰지 못했습니다: $($_.Exception.Message) 폴더 쓰기 권한을 확인하세요."
    }
    $adminText = @(
        'SUNSET CMS 최초 관리자 계정 (install 자동 생성)'
        "관리자 포털: http://localhost:$FeAuthorPort"
        "공개 사이트: http://localhost:$FePublishPort"
        "아이디: $AdminUserid"
        "비밀번호: $NewAdminPassword"
        '주의: 첫 로그인 시 비밀번호 변경이 강제됩니다. 변경 후 이 파일과'
        "      $EnvFile 의 CMS_BOOTSTRAP_ADMIN_PASSWORD 를 삭제하세요."
        ''
        '권한별 테스트 계정 (로컬 설치 전용, 공통 비밀번호)'
        '아이디: test-super-admin(SUPER_ADMIN) test-editor(EDITOR) test-reviewer(REVIEWER)'
        '        test-author(AUTHOR) test-viewer(VIEWER)'
        "비밀번호: $NewTestAccountPassword"
        "주의: 운영 환경에서는 사용자 관리에서 비활성·삭제하고 $EnvFile 의"
        '      CMS_TEST_ACCOUNTS_ENABLED 와 CMS_TEST_ACCOUNT_PASSWORD 를 제거하세요.'
    ) -join "`n"
    try {
        Write-Utf8NoBom $AdminFile ($adminText + "`n")
        Restrict-FileAcl $EnvFile
        Restrict-FileAcl $AdminFile
    } catch {
        Die 5 "$AdminFile 를 쓰지 못했습니다: $($_.Exception.Message)"
    }
}

# 이전 install이 남긴 portproxy(0.0.0.0:포트 -> 127.0.0.1:같은 포트)는
# 127.0.0.1 접속까지 가로채 자기 자신으로 되돌리므로, 헬스체크가
# "기본 연결이 닫혔습니다"로 계속 끊긴다. 기동 전에 지우고, LAN용
# portproxy는 아래에서 LAN IP 주소로만 다시 건다.
function Test-IsAdmin {
    try {
        $principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
        return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    } catch { return $false }
}
function Get-PortProxyTarget($ListenAddress, $Port) {
    # netsh show 출력에서 해당 리슨 규칙의 연결 대상을 읽는다(없으면 '').
    $shown = (& netsh interface portproxy show v4tov4 2>$null | Out-String)
    $escaped = [regex]::Escape($ListenAddress)
    if ($shown -match "(?m)^$escaped\s+$Port\s+(\S+)\s+(\d+)\s*$") {
        return "$($Matches[1]):$($Matches[2])"
    }
    return ''
}
if (-not $DryRun) {
    foreach ($port in @($FePublishPort, $FeAuthorPort)) {
        # 이전 install이 만든 규칙(0.0.0.0:포트 -> 127.0.0.1:같은 포트)만
        # 지운다. 다른 대상을 가리키는 사용자 규칙은 건드리지 않는다.
        $target = Get-PortProxyTarget '0.0.0.0' $port
        if ($target -eq "127.0.0.1:$port") {
            if (Test-IsAdmin) {
                & netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=$port | Out-Null
            } else {
                Warn "이전 portproxy 규칙(0.0.0.0:$port)이 남아 있어 헬스체크 연결이 닫힐 수 있습니다. 관리자 PowerShell에서 삭제하세요: netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=$port"
            }
        } elseif ($target) {
            Warn "portproxy 규칙 0.0.0.0:$port -> $target 는 SUNSET CMS가 만든 규칙이 아니어서 그대로 둡니다."
        }
    }
}

# ------------------------------------------------- DB 이중화 사전 준비
# 기존 볼륨에 HA를 켜면 init-replication.sh(최초 초기화 전용)가 다시
# 돌지 않아 pg_hba 복제 규칙이 없다. 앱 기동 전에 주 DB만 올려 규칙을
# 적용·검증하고, 안 되면 명확히 중단한다.
if ($script:DbHaEnabled) {
    if ($DryRun) {
        Info '[dry-run] DB 이중화: 주 DB를 먼저 기동해 pg_hba 복제 규칙을 적용하고 wal_level·복제 슬롯 설정을 검증한 뒤 전체 기동합니다. 완료 조건에 복제본 스트리밍 확인이 포함됩니다.'
    } else {
        Info 'DB 이중화 사전 준비: 주 DB 기동 후 복제 규칙 적용·검증'
        $code = Invoke-Compose @('up', '-d', '--no-deps', '--force-recreate', 'postgres')
        if ($code -ne 0) {
            Die 6 "DB 이중화 사전 준비에서 주 DB 기동에 실패했습니다(종료 코드 $code). 앱은 기동하지 않았습니다."
        }
        $pgUserHa = Get-EnvValue (Read-EnvText) 'POSTGRES_USER'
        if ($pgUserHa -eq '') { $pgUserHa = 'cms_user' }
        $haWaited = 0
        while ($true) {
            $ready = Invoke-ComposeCapture @('exec', '-T', 'postgres', 'pg_isready', '-U', $pgUserHa, '-d', 'sunset-cms')
            if ($ready -match 'accepting connections') { break }
            $haWaited += 5
            if ($haWaited -ge 180) {
                Die 6 '주 DB가 180초 안에 응답하지 않아 DB 이중화를 켤 수 없습니다. 앱은 기동하지 않았습니다.'
            }
            Start-Sleep -Seconds 5
        }
        $hbaScript = 'HBA="${PGDATA:-/var/lib/postgresql/data}/pg_hba.conf"; if ! grep -qE "^[[:space:]]*host[[:space:]]+replication[[:space:]]" "$HBA"; then echo "host replication ${POSTGRES_USER:-cms_user} all scram-sha-256" >> "$HBA"; fi'
        $code = Invoke-Compose @('exec', '-T', 'postgres', 'sh', '-c', $hbaScript)
        if ($code -ne 0) {
            Die 6 'pg_hba 복제 규칙 적용에 실패했습니다. 기존 볼륨 권한을 확인하세요. 앱은 기동하지 않았습니다.'
        }
        $haCheck = Invoke-ComposeCapture @('exec', '-T', 'postgres', 'psql', '-U', $pgUserHa, '-d', 'sunset-cms', '-tAc', "SELECT pg_reload_conf(); SELECT current_setting('wal_level') || '|' || current_setting('max_wal_senders') || '|' || current_setting('max_replication_slots') || '|' || (SELECT COUNT(*) FROM pg_hba_file_rules WHERE type = 'host' AND database @> ARRAY['replication'] AND error IS NULL)")
        $haCheck = ($haCheck -split "`n")[-1].Trim()
        if ($haCheck -match '^replica\|[1-9][0-9]*\|[1-9][0-9]*\|[1-9][0-9]*$') {
            Info "복제 규칙·설정 검증 완료: $haCheck"
        } else {
            Die 6 "복제 설정 검증에 실패했습니다 (wal_level|max_wal_senders|max_replication_slots|복제 규칙 수 = $haCheck). 앱은 기동하지 않았습니다."
        }
    }
}

# ---------------------------------------------------------------- 전체 기동
Step '9/10 전체 스택 기동 (처음에는 수 분 걸릴 수 있습니다)'
if ($DryRun) {
    Info "[dry-run] $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile up -d"
} else {
    Resolve-PodmanExe | Out-Null
    if ($script:PodmanExe) {
        Info "podman 실행 파일: $script:PodmanExe"
    } else {
        Warn 'podman 실행 파일 전체 경로를 확정하지 못했습니다. compose 서브프로세스가 podman을 찾지 못할 수 있습니다.'
    }
    $code = Invoke-Compose @('up', '-d', '--force-recreate', '--remove-orphans')
    if ($code -ne 0) {
        Warn '기동에 실패했습니다. 10초 후 한 번 더 시도합니다.'
        Start-Sleep -Seconds 10
        $code = Invoke-Compose @('up', '-d', '--force-recreate', '--remove-orphans')
    }
    if ($code -ne 0) {
        Warn '최근 로그(자동 출력):'
        Invoke-Compose @('logs', '--tail', '50') | Out-Null
        Die 6 "기동에 실패했습니다(종료 코드 $code). 오류 구분: FileNotFoundError 또는 [WinError 2]가 보이면 compose가 podman 실행 파일을 찾지 못한 것입니다. 새 PowerShell 창에서 'podman --version'과 'where.exe podman'으로 설치 경로를 확인하고, 그 폴더가 PATH에 있는지 보세요. 'failed to connect to the docker API' 또는 npipe가 보이면 Docker API 파이프(win-sshproxy) 문제입니다. 로그 확인: 새 PowerShell 창을 열어 저장소 폴더로 이동한 뒤 $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile logs --tail 100 을 실행하세요. (포트 $FePublishPort/$FeAuthorPort/$ApiAuthorPort/$ApiPublishPort 사용 여부와 Podman 머신 메모리 8GB 이상인지 확인하세요)"
    }
}

# ---------------------------------------------------------------- 헬스체크
Step "10/10 헬스체크와 DB 마이그레이션·최초 관리자 확인 (최대 ${HealthTimeout}초)"
# localhost는 Windows에서 IPv6(::1)로 먼저 풀려 Podman(WSL2) IPv4 포트
# 포워딩에 닿지 못하고 오래 멈출 수 있다. 헬스체크는 전부 127.0.0.1로 한다.
$urls = @(
    "http://127.0.0.1:$ApiAuthorPort/actuator/health/liveness",
    "http://127.0.0.1:$ApiPublishPort/actuator/health/liveness",
    "http://127.0.0.1:$WorkerPort/actuator/health/liveness",
    "http://127.0.0.1:$FeAuthorPort/api/health",
    "http://127.0.0.1:$FePublishPort/api/health"
)
if ($DryRun) {
    Info "[dry-run] 백엔드·worker($ApiAuthorPort/$ApiPublishPort/$WorkerPort)와 프론트($FeAuthorPort/$FePublishPort) 헬스체크를 기다리고, Flyway 이력과 관리자 계정을 DB에서 확인합니다."
} else {
    # 프록시 환경에서도 localhost 헬스체크가 프록시를 타지 않게 한다.
    if ($env:NO_PROXY -notmatch 'localhost') { $env:NO_PROXY = "localhost,127.0.0.1,$env:NO_PROXY" }
    $deadline = (Get-Date).AddSeconds($HealthTimeout)
    $healthStart = Get-Date
    foreach ($url in $urls) {
        $ok = $false
        $lastError = ''
        $lastReport = Get-Date
        $lastPsCheck = Get-Date
        while (-not $ok) {
            try {
                # keep-alive로 재사용된 연결이 서버 쪽에서 먼저 닫히면
                # "기본 연결이 닫혔습니다"가 반복될 수 있어 매번 새로 연다.
                # Connection: close 헤더를 직접 넣으면 PowerShell 5.1이
                # KeepAlive 기본값과 충돌해 요청 전에 예외를 던지므로
                # 전용 스위치 -DisableKeepAlive를 쓴다.
                $resp = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5 -DisableKeepAlive
                if ($resp.StatusCode -eq 200) { $ok = $true }
                else { $lastError = "HTTP $($resp.StatusCode)" }
            } catch {
                $lastError = $_.Exception.Message
            }
            if ($ok) { break }
            $now = Get-Date
            if ($now -ge $deadline) {
                Warn '헬스체크 시간 초과. 최근 로그(자동 출력):'
                Invoke-Compose @('ps') | Out-Null
                Invoke-Compose @('logs', '--tail', '50') | Out-Null
                Die 7 "헬스체크 시간 초과: $url 이 응답하지 않습니다(마지막 오류: $lastError). 상태 확인: 새 PowerShell 창을 열어 저장소 폴더로 이동한 뒤 $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile ps 와 logs --tail 100 을 실행하세요. Podman 머신 메모리와 vm.max_map_count를 확인하세요."
            }
            # 컨테이너가 이미 종료됐으면 시간 초과까지 기다리지 않고 바로 알린다.
            if (($now - $lastPsCheck).TotalSeconds -ge 30) {
                $lastPsCheck = $now
                $baseArgs = @(Get-ComposeBaseArgs $EnvFile)
                $psOut = (& $Compose[0] @baseArgs ps 2>&1 | Out-String)
                if ($psOut -match '(?im)^.*sunset-cms[-_](fe-author|fe-publish|publish-proxy|api-author|api-publish|worker)[-_]1.*\b(Exited|Dead)\b.*$') {
                    Warn "컨테이너가 종료됐습니다: $($Matches[0].Trim())"
                    Invoke-Compose @('logs', '--tail', '50') | Out-Null
                    Die 7 "헬스체크 실패: 컨테이너가 종료되어 $url 이 응답할 수 없습니다. 위 로그를 확인하세요."
                }
            }
            # 멈춘 것처럼 보이지 않게 15초마다 진행 상황을 알린다.
            if (($now - $lastReport).TotalSeconds -ge 15) {
                $lastReport = $now
                $elapsed = [int]($now - $healthStart).TotalSeconds
                Info "대기 중: $url (경과 ${elapsed}초 / 최대 ${HealthTimeout}초, 마지막 오류: $lastError)"
            }
            Start-Sleep -Seconds 5
        }
        Info "정상: $url"
    }

    if ($script:DbHaEnabled) {
        # 완료 조건: 복제본이 스탠바이로 스트리밍 중이어야 한다.
        $pgUserHa = Get-EnvValue (Read-EnvText) 'POSTGRES_USER'
        if ($pgUserHa -eq '') { $pgUserHa = 'cms_user' }
        $replicaOk = $false
        while ((Get-Date) -lt $deadline) {
            $inRecovery = Invoke-ComposeCapture @('exec', '-T', 'postgres-replica', 'psql', '-U', $pgUserHa, '-d', 'sunset-cms', '-tAc', 'SELECT pg_is_in_recovery()')
            $streaming = Invoke-ComposeCapture @('exec', '-T', 'postgres', 'psql', '-U', $pgUserHa, '-d', 'sunset-cms', '-tAc', "SELECT COUNT(*) FROM pg_stat_replication WHERE state = 'streaming'")
            if ($inRecovery -eq 't' -and $streaming -match '^[1-9]') { $replicaOk = $true; break }
            Info "대기 중: 복제본 스트리밍 (in_recovery=$inRecovery, streaming=$streaming)"
            Start-Sleep -Seconds 5
        }
        if (-not $replicaOk) {
            Invoke-Compose @('ps') | Out-Null
            Invoke-Compose @('logs', 'postgres-replica', '--tail', '50') | Out-Null
            Die 7 '복제본이 스트리밍 상태가 되지 않아 DB 이중화 완료 조건을 충족하지 못했습니다. 위 로그와 docs/operations/database-ha.md 를 확인하세요.'
        }
        Info '정상: 복제본 스트리밍 확인'
    }
    $envText = Read-EnvText
    $pgUser = Get-EnvValue $envText 'POSTGRES_USER'
    if ($pgUser -eq '') { $pgUser = 'cms_user' }
    function Invoke-Psql($Query) {
        $baseArgs = @(Get-ComposeBaseArgs $EnvFile)
        $out = & $Compose[0] @baseArgs exec -T postgres psql -U $pgUser -d sunset-cms -tAc $Query 2>$null
        if ($LASTEXITCODE -ne 0) { return '' }
        return ("$out").Trim()
    }
    $failed = Invoke-Psql 'SELECT COUNT(*) FROM flyway_schema_history WHERE success = false;'
    if ($failed -ne '0') {
        Die 8 "Flyway 마이그레이션 실패 이력이 있거나 DB 조회에 실패했습니다(실패 건수: $failed). 로그 확인: 새 PowerShell 창을 열어 저장소 폴더로 이동한 뒤 $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile logs api-author --tail 100 을 실행하세요."
    }
    Info 'Flyway 마이그레이션 정상(실패 0건)'
    # 보존된 .env 값이라 작은따옴표가 섞일 수 있어 SQL 문자열 이스케이프한다.
    $adminUseridSql = $AdminUserid -replace "'", "''"
    $admins = Invoke-Psql "SELECT COUNT(*) FROM cms_user WHERE userid = '$adminUseridSql' AND role_id = 'SUPER_ADMIN';"
    if ($admins -ne '1') {
        Die 8 "최초 관리자 계정($AdminUserid)을 확인하지 못했습니다(조회 결과: $admins). 로그 확인: 새 PowerShell 창을 열어 저장소 폴더로 이동한 뒤 $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile logs api-author --tail 100 을 실행하세요."
    }
    Info "최초 관리자 계정 확인: $AdminUserid (SUPER_ADMIN)"
}

# 빌드할 때마다 쌓이는 dangling 이미지(<none>:<none>)만 정리한다.
# 사용 중 이미지는 건드리지 않으며(-a 사용 금지), 실패해도 설치는 성공이다.
if ($DryRun) {
    Info '[dry-run] podman image prune -f 로 dangling 이미지만 정리합니다.'
} else {
    Resolve-PodmanExe | Out-Null
    $podmanCmd = if ($script:PodmanExe) { $script:PodmanExe } else { 'podman' }
    Info 'dangling 이미지 정리 중 (podman image prune -f)'
    & $podmanCmd image prune -f | Out-Null
    foreach ($img in @(& $podmanCmd images -f dangling=true -q 2>$null)) {
        if ($img -and -not @(& $podmanCmd ps -a --filter "ancestor=$img" -q 2>$null)) {
            & $podmanCmd rmi -f $img *> $null
        }
    }
}


# ------------------------------------------------------------ LAN IP 접속
# Podman(WSL2) 포트 포워딩은 Windows localhost에만 닿는 경우가 많아,
# LAN IP로 접속하려면 방화벽 허용과 portproxy가 필요하다. 리슨 주소는
# 반드시 LAN IP로 한정한다. 0.0.0.0으로 걸면 127.0.0.1 접속까지
# 가로채 같은 포트로 되돌리는 루프가 되어 연결이 닫힌다.
# 관리자 권한이 있으면 자동 설정하고, 없으면 실행할 명령을 안내한다.
function Get-LanIp {
    # 기본 게이트웨이가 있는 어댑터의 IPv4를 LAN IP로 본다. 게이트웨이
    # 없는 가상/VPN 어댑터 주소를 먼저 집으면 LAN에서 닿지 않는다.
    try {
        $configs = @(Get-NetIPConfiguration -ErrorAction Stop |
            Where-Object {
                $_.IPv4DefaultGateway -and $_.IPv4Address -and
                $_.NetAdapter.Status -eq 'Up'
            } |
            Sort-Object { $_.IPv4DefaultGateway.InterfaceMetric })
        foreach ($config in $configs) {
            foreach ($addr in @($config.IPv4Address)) {
                if ($addr.IPAddress -notlike '127.*' -and $addr.IPAddress -notlike '169.254.*') {
                    return $addr.IPAddress
                }
            }
        }
        return ''
    } catch { return '' }
}
function Test-SunsetFirewallRule($RuleName, $Port) {
    # 같은 이름의 규칙이 있어도 우리 규칙(인바운드 허용, 해당 포트,
    # Private/Domain 프로파일)인지 확인한다. 남의 규칙이면 완료로 치지 않는다.
    $rules = @(Get-NetFirewallRule -DisplayName $RuleName -ErrorAction SilentlyContinue)
    foreach ($rule in $rules) {
        if ($rule.Direction -ne 'Inbound' -or $rule.Action -ne 'Allow' -or $rule.Enabled -ne 'True') {
            continue
        }
        $profile = "$($rule.Profile)"
        if ($profile -notmatch 'Private|Domain') { continue }
        $portFilter = $rule | Get-NetFirewallPortFilter -ErrorAction SilentlyContinue
        if ($portFilter -and "$($portFilter.LocalPort)" -eq "$Port" -and $portFilter.Protocol -eq 'TCP') {
            return $true
        }
    }
    return $false
}
$script:LanIp = Get-LanIp
if ($DryRun) {
    Info "[dry-run] LAN IP 접속용 방화벽 허용과 portproxy($FePublishPort/$FeAuthorPort)를 설정합니다(관리자 권한 필요, 없으면 명령 안내)."
} else {
    $isAdmin = Test-IsAdmin
    $listenIp = if ($script:LanIp) { $script:LanIp } else { '<PC의 LAN IP>' }
    foreach ($port in @($FePublishPort, $FeAuthorPort)) {
        $ruleName = "SUNSET CMS $port"
        if ($isAdmin -and $script:LanIp) {
            try {
                if (-not (Test-SunsetFirewallRule $ruleName $port)) {
                    $existing = @(Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue)
                    if ($existing.Count -gt 0) {
                        Warn "방화벽 규칙 '$ruleName' 이(가) 이미 있지만 SUNSET CMS 규칙(인바운드 허용·TCP $port·Private/Domain)이 아니어서 덮어쓰지 않습니다. 규칙을 확인하세요."
                    } else {
                        # 공용(Public) 네트워크까지 열지 않는다: LAN은 Private/Domain.
                        New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port -Profile Private, Domain | Out-Null
                    }
                }
                $zeroTarget = Get-PortProxyTarget '0.0.0.0' $port
                if ($zeroTarget -eq "127.0.0.1:$port") {
                    & netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=$port | Out-Null
                }
                $lanTarget = Get-PortProxyTarget $script:LanIp $port
                if ($lanTarget -and $lanTarget -ne "127.0.0.1:$port") {
                    Warn "portproxy 규칙 $($script:LanIp):$port -> $lanTarget 는 SUNSET CMS 규칙이 아니어서 덮어쓰지 않습니다."
                } else {
                    if ($lanTarget) {
                        & netsh interface portproxy delete v4tov4 listenaddress=$script:LanIp listenport=$port | Out-Null
                    }
                    & netsh interface portproxy add v4tov4 listenaddress=$script:LanIp listenport=$port connectaddress=127.0.0.1 connectport=$port | Out-Null
                    if ((Test-SunsetFirewallRule $ruleName $port) -and
                        ((Get-PortProxyTarget $script:LanIp $port) -eq "127.0.0.1:$port")) {
                        Info "LAN 접속 설정 완료: 방화벽 허용(Private/Domain) + portproxy $($script:LanIp):$port"
                    } else {
                        Warn "LAN 접속 설정을 확인하지 못했습니다($port). 방화벽 규칙과 portproxy를 수동으로 확인하세요."
                    }
                }
            } catch {
                Warn "LAN 접속 자동 설정 실패($port): $($_.Exception.Message)"
            }
        } else {
            Warn "LAN IP 접속이 안 되면 관리자 PowerShell에서 아래 두 줄을 실행하세요($port):"
            Write-Host "    New-NetFirewallRule -DisplayName `"$ruleName`" -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port -Profile Private,Domain"
            Write-Host "    netsh interface portproxy add v4tov4 listenaddress=$listenIp listenport=$port connectaddress=127.0.0.1 connectport=$port"
        }
    }
}

# -------------------------------------------------------------------- 완료
Write-Host "`n============================================================"
Write-Host "SUNSET CMS 셋업 완료 (기존 데이터 처리: $($script:ResetData))"
Write-Host "  공개 사이트 (publish): http://localhost:$FePublishPort"
Write-Host "  관리자 포털 (author) : http://localhost:$FeAuthorPort"
if ($script:LanIp) {
    Write-Host "  LAN 접속 (publish)   : http://$($script:LanIp):$FePublishPort"
    Write-Host "  LAN 접속 (author)    : http://$($script:LanIp):$FeAuthorPort"
}
Write-Host "  관리자 아이디        : $AdminUserid"
if ($DryRun) {
    Write-Host "  관리자 비밀번호      : [dry-run] Y면 새로 생성, N이면 기존 값 유지($AdminFile 참조)."
} elseif ($KeepSecrets) {
    Write-Host "  관리자 비밀번호      : 기존 값 유지 ($AdminFile 참조)"
    Write-Host "  비밀번호 저장 파일   : $AdminFile (커밋 금지)"
} else {
    Write-Host "  관리자 비밀번호      : $NewAdminPassword  (새로 생성, 이번 실행에서만 표시)"
    Write-Host "  비밀번호 저장 파일   : $AdminFile (커밋 금지)"
}
Write-Host "  첫 로그인 시 비밀번호 변경이 강제됩니다. 변경 후 $AdminFile 와"
Write-Host "  $EnvFile 의 CMS_BOOTSTRAP_ADMIN_PASSWORD 를 삭제하세요."
Write-Host '  테스트 계정          : test-super-admin/test-editor/test-reviewer/test-author/test-viewer'
Write-Host "                         공통 비밀번호는 $AdminFile 에 함께 저장됩니다(운영 전 비활성·삭제)."
Write-Host "  종료: $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile down"
Write-Host '  주의: install 재실행 시 Y를 고르면 기존 데이터가 모두 삭제되고, N이면 유지 배포됩니다.'
Write-Host '============================================================'
exit 0
