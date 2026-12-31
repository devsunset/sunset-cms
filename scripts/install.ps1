<#
.SYNOPSIS
  SUNSET CMS 원클릭 설치 (Windows)
.DESCRIPTION
  git clone 후 저장소 루트의 install.bat 를 실행하면 이 스크립트가 호출됩니다.
  하는 일: winget으로 Podman 설치 -> podman machine init/start (WSL2)
           -> 이미지 빌드 -> 기존 데이터 초기화
           -> 비밀값 자동 생성(deploy/compose/.env) -> 전체 스택 기동
              (author/publish/worker + PostgreSQL/Redis/Elasticsearch/Silo)
           -> 헬스체크 대기 -> DB 마이그레이션·최초 관리자 확인
           -> 접속 주소와 관리자 계정 안내
  초기화 정책: 실행할 때마다 기존 SUNSET CMS 데이터(컨테이너, 볼륨 4개,
    비밀값 .env, 최초 관리자 파일)를 모두 지우고 새로 등록합니다.
    기존 데이터가 있으면 삭제 직전에 확인을 묻고(기본값: 취소),
    비대화형 실행은 -Yes 없이는 중단됩니다. 최초 설치(기존 상태 없음)는
    확인 없이 진행합니다. 이미지 빌드가 실패하면 기존 데이터는 그대로입니다.
    .env의 비비밀 설정(포트, IMAGE_TAG 등 허용목록)만 보존하고 비밀값은
    전부 새로 생성합니다.
.PARAMETER DryRun
  실제 설치/변경 없이 수행할 단계와 삭제 계획만 출력합니다.
.PARAMETER Yes
  기존 데이터 삭제 확인을 생략합니다(비대화형 실행용).
.NOTES
  종료 코드: 0 성공, 2 사용법 오류, 3 Podman/WSL2 설치 실패,
             4 compose 제공자 없음, 5 비밀값/.env 실패,
             6 빌드/기동 실패, 7 헬스체크 시간 초과, 8 관리자 확인 실패,
             9 삭제 확인 없음/사용자 취소(기존 데이터 유지),
             10 초기화 실패(볼륨 등 잔존, 새 비밀값 미생성)
  사전 요구: Windows 10 21H2+/11, WSL2(없으면 안내 후 중단), winget.
  Podman 설치 자체는 관리자 권한이 필요 없지만, WSL2 최초 설치는
  관리자 PowerShell에서 'wsl --install' 후 재부팅이 필요합니다.
#>
[CmdletBinding()]
param([switch]$DryRun, [switch]$Yes)

$ErrorActionPreference = 'Continue'
if ($env:INSTALL_DRY_RUN -eq '1') { $DryRun = $true }
if ($env:INSTALL_YES -eq '1') { $Yes = $true }

$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir
$ComposeFile = 'deploy/compose/compose.yaml'
$EnvFile = 'deploy/compose/.env'
$AdminFile = 'deploy/compose/initial-admin.txt'
$HealthTimeout = 900
if ($env:INSTALL_TIMEOUT) { $HealthTimeout = [int]$env:INSTALL_TIMEOUT }
$VolumeBases = @('postgres-data', 'redis-data', 'es-data', 'minio-data')
$RequiredKeys = @('POSTGRES_PASSWORD', 'REDIS_PASSWORD', 'ES_PASSWORD', 'MINIO_ROOT_USER',
    'MINIO_ROOT_PASSWORD', 'CMS_AUTH_PASSWORD_PEPPER', 'CMS_STORAGE_SIGNED_URL_SECRET',
    'AUTH_SECRET', 'CMS_REVALIDATE_SECRET', 'CMS_BOOTSTRAP_ADMIN_PASSWORD')
# 초기화해도 보존하는 비비밀 설정. 비밀값과 그 외 키는 전부 버린다.
# SPRING_PROFILES_ACTIVE is not preserved: install is the local/dev
# installer and must come up on the local profile (see install.sh).
$PreserveKeys = @('POSTGRES_USER', 'CMS_BOOTSTRAP_ADMIN_USERID', 'CMS_BOOTSTRAP_ADMIN_EMAIL', 'MINIO_CORS_ALLOW_ORIGIN', 'POSTGRES_PORT', 'REDIS_PORT',
    'ES_PORT', 'MINIO_PORT', 'MINIO_CONSOLE_PORT', 'API_AUTHOR_PORT', 'API_PUBLISH_PORT',
    'WORKER_PORT', 'FE_AUTHOR_PORT', 'FE_PUBLISH_PORT', 'FE_AUTHOR_BIND', 'FE_PUBLISH_BIND', 'IMAGE_TAG',
    'STORAGE_CLOUD_BUCKET', 'STORAGE_CLOUD_PUBLIC_ENDPOINT', 'CORS_ALLOWED_ORIGINS',
    'AUTH_URL', 'FE_PUBLISH_TLS_PORT',
    'NGINX_TLS_CERT', 'NGINX_TLS_KEY', 'NGINX_TLS_CERT_DIR',
    'NGINX_TLS_REDIRECT', 'NGINX_TLS_REDIRECT_PORT', 'NGINX_TRUSTED_PROXIES')
$PortKeys = @('POSTGRES_PORT', 'REDIS_PORT', 'ES_PORT', 'MINIO_PORT', 'MINIO_CONSOLE_PORT',
    'API_AUTHOR_PORT', 'API_PUBLISH_PORT', 'WORKER_PORT', 'FE_AUTHOR_PORT', 'FE_PUBLISH_PORT',
    'FE_PUBLISH_TLS_PORT', 'NGINX_TLS_REDIRECT_PORT')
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
    if ($Text -match "(?m)^$Key=(.*)$") { return $Matches[1].Trim() }
    return ''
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
Write-Host '============================================================'
Write-Host '[경고] SUNSET CMS install은 초기화 설치입니다.'
Write-Host '  실행할 때마다 기존 SUNSET CMS 데이터(컨테이너, 볼륨 4개,'
Write-Host "  비밀값 $EnvFile, 최초 관리자 파일)를 모두 지우고 새로 등록합니다."
Write-Host '  기존 데이터가 있으면 삭제 직전에 확인을 묻습니다(기본값: 취소).'
Write-Host '  비대화형 실행은 -Yes 없이는 중단됩니다.'
Write-Host '============================================================'
if ($DryRun) { Info '드라이런 모드: 실제 설치/변경 없이 단계와 삭제 계획만 출력합니다.' }

# ------------------------------------------------------------------ WSL2 확인
Step '1/9 WSL2 확인'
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
Step '2/9 Podman 확인'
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
Step '3/9 Podman 머신 확인 (init/start)'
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
Step '4/9 compose 제공자 확인'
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
    $base += @('-f', $ComposeFile, '--env-file', $EnvFileOverride)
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

# ------------------------------------------- Docker API 파이프 검사·복구
function Get-PodmanMachineName {
    $names = & podman machine list --format '{{.Name}}' 2>$null
    foreach ($name in @($names)) {
        $trimmed = "$name".Trim().TrimEnd('*')
        if ($trimmed) { return $trimmed }
    }
    return 'podman-machine-default'
}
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
    foreach ($proc in @(Get-Process -Name 'win-sshproxy' -ErrorAction SilentlyContinue)) {
        Info "win-sshproxy 잔재 프로세스 종료: PID $($proc.Id)"
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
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
    Info '기존 SUNSET CMS 상태를 발견했습니다. 이번 실행에서 아래 항목을 모두 삭제하고 새로 등록합니다:'
    Write-ExistingItems
} else {
    Info '기존 SUNSET CMS 상태가 없습니다(최초 설치). 삭제 확인 없이 진행합니다.'
}
# 비대화형인데 삭제 확인을 받을 수 없으면 긴 빌드 전에 중단한다.
if ($HasExisting -and -not $DryRun -and -not $Yes -and [Console]::IsInputRedirected) {
    Die 9 '기존 데이터를 삭제해야 하지만 비대화형 실행이라 확인을 받을 수 없습니다. 기존 데이터는 그대로입니다. 삭제에 동의하면 install.bat -Yes 로 다시 실행하세요.'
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
    if (($PortKeys -contains $key) -and ($value -notmatch '^\d+$')) {
        Warn "$key 값이 숫자가 아니라 보존하지 않습니다: $value"
        continue
    }
    $Preserved[$key] = $value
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
        foreach ($key in $Preserved.Keys) { $tmpLines += "$key=$($Preserved[$key])" }
        try {
            Write-Utf8NoBom $script:BuildEnvTmp (($tmpLines -join "`n") + "`n")
        } catch {
            Die 5 "빌드용 임시 env 파일을 쓰지 못했습니다: $($_.Exception.Message)"
        }
        $BuildEnvFile = $script:BuildEnvTmp
    }
}

# ------------------------------------------------------------ 이미지 빌드
Step '사전점검 (디스크·메모리·포트)'
try {
    $drive = Get-PSDrive -Name (Split-Path -Qualifier (Get-Location).Path).TrimEnd(':') -ErrorAction Stop
    if ($drive.Free -lt 10GB) {
        Die 6 "디스크 여유 공간이 10GB 미만입니다. 공간을 확보한 뒤 다시 실행하세요. 기존 데이터는 삭제하지 않았습니다."
    }
} catch { if ($_.Exception.Message -match '10GB') { throw } }
try {
    $totalMem = (Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory
    if ($totalMem -lt 8GB) { Warn 'PC 메모리가 8GB 미만입니다. Elasticsearch 포함 스택이 느리거나 기동에 실패할 수 있습니다.' }
} catch { }
foreach ($checkPort in @(3000, 3001, 8081, 8082)) {
    try {
        $listening = Get-NetTCPConnection -State Listen -LocalPort $checkPort -ErrorAction Stop
        if ($listening) { Warn "포트 $checkPort 가 이미 사용 중입니다. 기존 SUNSET CMS가 아니면 기동이 실패할 수 있습니다." }
    } catch { }
}
Step '5/9 이미지 빌드 (기존 데이터는 아직 삭제하지 않습니다)'
Info '서비스: postgres, redis, elasticsearch, minio(Silo), api-author, api-publish, worker, fe-author, fe-publish, publish-proxy(nginx)'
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
    Info "[dry-run] $($Compose -join ' ') -f $ComposeFile --env-file $BuildEnvFile pull postgres redis elasticsearch minio"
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
    $code = Invoke-Compose @('pull', 'postgres', 'redis', 'elasticsearch', 'minio') $BuildEnvFile
    if ($code -ne 0) {
        Die 6 "인프라 이미지 준비(pull)에 실패했습니다(종료 코드 $code). 기존 데이터는 삭제하지 않았습니다. 네트워크를 확인하고 다시 실행하세요."
    }
}

# ---------------------------------------------------------- 기존 데이터 초기화
Step '6/9 기존 데이터 초기화'
if (-not $HasExisting) {
    Info '삭제할 기존 데이터가 없습니다.'
} elseif ($DryRun) {
    Info '[dry-run] 삭제 계획(실제로는 아무것도 지우지 않음):'
    Write-ExistingItems
    Info '[dry-run] 삭제 직전 확인 프롬프트(기본값: 취소, -Yes면 생략) 후 실행:'
    Info "[dry-run] $($Compose -join ' ') -f $ComposeFile down -v 로 컨테이너·볼륨 삭제"
    Info '[dry-run] 남은 컨테이너/볼륨이 있으면 개별 삭제하고, 그래도 남으면 새 비밀값 생성 전에 중단'
    Info "[dry-run] $EnvFile 와 $AdminFile 삭제 후 비밀값 전부 재생성"
    if ($Preserved.Count -gt 0) {
        Info "[dry-run] 보존되는 비비밀 설정: $($Preserved.Keys -join ' ')"
    }
} else {
    if ($Yes) {
        Info '-Yes: 삭제 확인을 생략하고 아래 항목을 모두 삭제합니다:'
        Write-ExistingItems
    } else {
        Write-Host "`n[경고] 아래 기존 SUNSET CMS 항목을 모두 삭제하고 새로 등록합니다. 복구할 수 없습니다."
        Write-ExistingItems
        $answer = Read-Host '계속하시겠습니까? [y/N]'
        if ($answer -notmatch '^(y|yes)$') {
            Die 9 '사용자가 취소했습니다. 기존 데이터는 그대로입니다.'
        }
    }
    $code = Invoke-Compose @('down', '-v') $BuildEnvFile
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
        Info "보존되는 비비밀 설정: $($Preserved.Keys -join ' ')"
    }
}
if ($script:BuildEnvTmp -and (Test-Path $script:BuildEnvTmp)) {
    Remove-Item $script:BuildEnvTmp -Force -ErrorAction SilentlyContinue
    $script:BuildEnvTmp = ''
}

# ------------------------------------------------------------- 비밀값 / .env
Step "7/9 비밀값과 $EnvFile 새로 생성"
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
$AdminUserid = 'admin'
if ($Preserved.Contains('CMS_BOOTSTRAP_ADMIN_USERID')) {
    $AdminUserid = $Preserved['CMS_BOOTSTRAP_ADMIN_USERID']
}
$FeAuthorPort = Get-PortOf 'FE_AUTHOR_PORT' '3001'
$FePublishPort = Get-PortOf 'FE_PUBLISH_PORT' '3000'
$ApiAuthorPort = Get-PortOf 'API_AUTHOR_PORT' '8081'
$ApiPublishPort = Get-PortOf 'API_PUBLISH_PORT' '8082'
$WorkerPort = Get-PortOf 'WORKER_PORT' '8093'
if ($DryRun) {
    Info "[dry-run] $EnvFile 를 새로 만들고 비밀값 10키를 전부 자동 생성합니다."
    Info "[dry-run] 최초 관리자 비밀번호도 새로 생성해 1회 표시하고 $AdminFile 에 저장합니다."
} else {
    $envLines = @('# SUNSET CMS install 자동 생성 파일. 커밋 금지, 외부 공유 금지.')
    foreach ($key in $PreserveKeys) {
        if ($Preserved.Contains($key)) { $envLines += "$key=$($Preserved[$key])" }
    }
    if (-not $Preserved.Contains('POSTGRES_USER')) { $envLines += 'POSTGRES_USER=cms_user' }
    if (-not $Preserved.Contains('CMS_BOOTSTRAP_ADMIN_USERID')) { $envLines += 'CMS_BOOTSTRAP_ADMIN_USERID=admin' }
    # install은 로컬 설치용이다. compose 기본값(prod)과 무관하게 명시한다.
    $envLines += 'SPRING_PROFILES_ACTIVE=local'
    foreach ($key in $RequiredKeys) {
        if ($key -eq 'MINIO_ROOT_USER') {
            $value = 'sunsetadmin'
        } elseif ($key -eq 'CMS_BOOTSTRAP_ADMIN_PASSWORD') {
            $value = New-AdminPassword
            $NewAdminPassword = $value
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
if (-not $DryRun) {
    foreach ($port in @($FePublishPort, $FeAuthorPort)) {
        if (Test-IsAdmin) {
            & netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=$port | Out-Null
        } else {
            $shown = (& netsh interface portproxy show v4tov4 2>$null | Out-String)
            if ($shown -match "0\.0\.0\.0\s+$port\s+127\.0\.0\.1\s+$port") {
                Warn "이전 portproxy 규칙(0.0.0.0:$port)이 남아 있어 헬스체크 연결이 닫힐 수 있습니다. 관리자 PowerShell에서 삭제하세요: netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=$port"
            }
        }
    }
}

# ---------------------------------------------------------------- 전체 기동
Step '8/9 전체 스택 기동 (처음에는 수 분 걸릴 수 있습니다)'
if ($DryRun) {
    Info "[dry-run] $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile up -d"
} else {
    Resolve-PodmanExe | Out-Null
    if ($script:PodmanExe) {
        Info "podman 실행 파일: $script:PodmanExe"
    } else {
        Warn 'podman 실행 파일 전체 경로를 확정하지 못했습니다. compose 서브프로세스가 podman을 찾지 못할 수 있습니다.'
    }
    $code = Invoke-Compose @('up', '-d', '--force-recreate')
    if ($code -ne 0) {
        Warn '기동에 실패했습니다. 10초 후 한 번 더 시도합니다.'
        Start-Sleep -Seconds 10
        $code = Invoke-Compose @('up', '-d', '--force-recreate')
    }
    if ($code -ne 0) {
        Warn '최근 로그(자동 출력):'
        Invoke-Compose @('logs', '--tail', '50') | Out-Null
        Die 6 "기동에 실패했습니다(종료 코드 $code). 오류 구분: FileNotFoundError 또는 [WinError 2]가 보이면 compose가 podman 실행 파일을 찾지 못한 것입니다. 새 PowerShell 창에서 'podman --version'과 'where.exe podman'으로 설치 경로를 확인하고, 그 폴더가 PATH에 있는지 보세요. 'failed to connect to the docker API' 또는 npipe가 보이면 Docker API 파이프(win-sshproxy) 문제입니다. 로그 확인: 새 PowerShell 창을 열어 저장소 폴더로 이동한 뒤 $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile logs --tail 100 을 실행하세요. (포트 $FePublishPort/$FeAuthorPort/$ApiAuthorPort/$ApiPublishPort 사용 여부와 Podman 머신 메모리 8GB 이상인지 확인하세요)"
    }
}

# ---------------------------------------------------------------- 헬스체크
Step "9/9 헬스체크와 DB 마이그레이션·최초 관리자 확인 (최대 ${HealthTimeout}초)"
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
                if ($psOut -match '(?im)^.*sunset-cms-(fe-author|fe-publish|publish-proxy|api-author|api-publish|worker)-1.*\b(Exited|Dead)\b.*$') {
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
    $admins = Invoke-Psql "SELECT COUNT(*) FROM cms_user WHERE userid = '$AdminUserid' AND role_id = 'SUPER_ADMIN';"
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
    try {
        $ip = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
            Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.PrefixOrigin -ne 'WellKnown' } |
            Select-Object -First 1 -ExpandProperty IPAddress
        return $ip
    } catch { return '' }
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
                if (-not (Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue)) {
                    New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port | Out-Null
                }
                & netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=$port | Out-Null
                & netsh interface portproxy delete v4tov4 listenaddress=$script:LanIp listenport=$port | Out-Null
                & netsh interface portproxy add v4tov4 listenaddress=$script:LanIp listenport=$port connectaddress=127.0.0.1 connectport=$port | Out-Null
                Info "LAN 접속 설정 완료: 방화벽 허용 + portproxy $($script:LanIp):$port"
            } catch {
                Warn "LAN 접속 자동 설정 실패($port): $($_.Exception.Message)"
            }
        } else {
            Warn "LAN IP 접속이 안 되면 관리자 PowerShell에서 아래 두 줄을 실행하세요($port):"
            Write-Host "    New-NetFirewallRule -DisplayName `"$ruleName`" -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port"
            Write-Host "    netsh interface portproxy add v4tov4 listenaddress=$listenIp listenport=$port connectaddress=127.0.0.1 connectport=$port"
        }
    }
}

# -------------------------------------------------------------------- 완료
Write-Host "`n============================================================"
Write-Host 'SUNSET CMS 셋업 완료 (초기화 후 새로 등록됨)'
Write-Host "  공개 사이트 (publish): http://localhost:$FePublishPort"
Write-Host "  관리자 포털 (author) : http://localhost:$FeAuthorPort"
if ($script:LanIp) {
    Write-Host "  LAN 접속 (publish)   : http://$($script:LanIp):$FePublishPort"
    Write-Host "  LAN 접속 (author)    : http://$($script:LanIp):$FeAuthorPort"
}
Write-Host "  관리자 아이디        : $AdminUserid"
if ($DryRun) {
    Write-Host "  관리자 비밀번호      : [dry-run] 새로 생성되어 1회만 화면에 표시되고 $AdminFile 에 저장됩니다."
} else {
    Write-Host "  관리자 비밀번호      : $NewAdminPassword  (새로 생성, 이번 실행에서만 표시)"
    Write-Host "  비밀번호 저장 파일   : $AdminFile (커밋 금지)"
}
Write-Host "  첫 로그인 시 비밀번호 변경이 강제됩니다. 변경 후 $AdminFile 와"
Write-Host "  $EnvFile 의 CMS_BOOTSTRAP_ADMIN_PASSWORD 를 삭제하세요."
Write-Host "  종료: $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile down"
Write-Host '  주의: install을 다시 실행하면 기존 데이터가 모두 삭제되고 새로 등록됩니다.'
Write-Host '============================================================'
exit 0
