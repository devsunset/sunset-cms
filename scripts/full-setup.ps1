<#
.SYNOPSIS
  Sunset CMS 원클릭 풀셋업 (Windows)
.DESCRIPTION
  git clone 후 저장소 루트의 full-setup.bat 를 실행하면 이 스크립트가 호출됩니다.
  하는 일: winget으로 Podman 설치 -> podman machine init/start (WSL2)
           -> 비밀값 자동 생성(deploy/compose/.env) -> 이미지 빌드
           -> 전체 스택 기동(author/publish/worker + PostgreSQL/Redis/
              Elasticsearch/Silo) -> DB 마이그레이션·최초 관리자 확인
           -> 헬스체크 대기 -> 접속 주소와 관리자 계정 안내
  멱등성: 이미 설치/실행 중이면 건너뛰고, 기존 .env 값은 유지합니다.
.PARAMETER DryRun
  실제 설치/변경 없이 수행할 단계만 출력합니다.
.NOTES
  종료 코드: 0 성공, 2 사용법 오류, 3 Podman/WSL2 설치 실패,
             4 compose 제공자 없음, 5 비밀값/.env 실패,
             6 빌드/기동 실패, 7 헬스체크 시간 초과, 8 관리자 확인 실패
  사전 요구: Windows 10 21H2+/11, WSL2(없으면 안내 후 중단), winget.
  Podman 설치 자체는 관리자 권한이 필요 없지만, WSL2 최초 설치는
  관리자 PowerShell에서 'wsl --install' 후 재부팅이 필요합니다.
#>
[CmdletBinding()]
param([switch]$DryRun)

$ErrorActionPreference = 'Continue'
if ($env:FULL_SETUP_DRY_RUN -eq '1') { $DryRun = $true }

$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir
$ComposeFile = 'deploy/compose/compose.yaml'
$EnvFile = 'deploy/compose/.env'
$AdminFile = 'deploy/compose/initial-admin.txt'
$HealthTimeout = 900
if ($env:FULL_SETUP_TIMEOUT) { $HealthTimeout = [int]$env:FULL_SETUP_TIMEOUT }

function Step($msg) { Write-Host "`n==> $msg" }
function Info($msg) { Write-Host "    $msg" }
function Warn($msg) { Write-Host "[주의] $msg" -ForegroundColor Yellow }
function Die($code, $msg) {
    Write-Host "`n[실패] $msg" -ForegroundColor Red
    exit $code
}
function Test-Cmd($name) { return [bool](Get-Command $name -ErrorAction SilentlyContinue) }
function Refresh-Path {
    # winget 설치 직후 같은 창에서는 PATH가 갱신되지 않아 podman을 못 찾을 수 있다.
    # 레지스트리의 Machine/User PATH를 다시 읽고, 현재 세션 PATH 항목은 유지한다.
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    $merged = @()
    foreach ($part in ("$machine;$user;$env:Path" -split ';')) {
        if ($part -and ($merged -notcontains $part)) { $merged += $part }
    }
    $env:Path = $merged -join ';'
}
function Add-KnownToolPaths {
    # PATH 등록이 늦거나 누락된 설치를 알려진 설치 폴더로 보완한다.
    $candidates = @(
        (Join-Path $env:ProgramFiles 'RedHat\Podman'),
        (Join-Path $env:LOCALAPPDATA 'Programs\RedHat\Podman'),
        (Join-Path $env:ProgramFiles 'Docker'),
        (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links')
    )
    foreach ($dir in $candidates) {
        if ((Test-Path (Join-Path $dir 'podman.exe')) -or (Test-Path (Join-Path $dir 'docker-compose.exe'))) {
            if (($env:Path -split ';') -notcontains $dir) { $env:Path = "$dir;$env:Path" }
        }
    }
}

if (-not (Test-Path $ComposeFile)) {
    Die 2 "저장소 루트에서 실행해야 합니다($ComposeFile 를 찾을 수 없음). git clone 한 폴더에서 full-setup.bat 를 실행하세요."
}
if ($DryRun) { Info '드라이런 모드: 실제 설치/변경 없이 단계만 출력합니다.' }

# ------------------------------------------------------------------ WSL2 확인
Step '1/7 WSL2 확인'
$wslOk = $false
if (Test-Cmd 'wsl') {
    & wsl --status *> $null
    if ($LASTEXITCODE -eq 0) { $wslOk = $true }
}
if ($wslOk) {
    Info 'WSL2 사용 가능'
} elseif ($DryRun) {
    Info '[dry-run] WSL2가 없으면 관리자 PowerShell에서 wsl --install 후 재부팅을 안내하고 중단합니다.'
} else {
    Die 3 'WSL2가 준비되지 않았습니다. 관리자 권한 PowerShell에서 "wsl --install" 을 실행하고 재부팅한 뒤 full-setup.bat 를 다시 실행하세요. (Podman 머신은 기본으로 WSL2를 사용합니다. Hyper-V를 쓰려면 Podman Desktop에서 provider를 바꾸세요.)'
}

# ---------------------------------------------------------------- Podman 설치
Step '2/7 Podman 확인'
Refresh-Path
Add-KnownToolPaths
if (Test-Cmd 'podman') {
    Info "Podman 이미 설치됨: $(& podman --version)"
} elseif ($DryRun) {
    Info '[dry-run] winget install --id RedHat.Podman -e --accept-source-agreements --accept-package-agreements'
} else {
    if (-not (Test-Cmd 'winget')) {
        Die 3 'winget을 찾을 수 없습니다. Microsoft Store에서 "앱 설치 관리자(App Installer)"를 설치하거나 https://podman.io 에서 Podman을 직접 설치한 뒤 다시 실행하세요.'
    }
    Info 'winget으로 Podman을 설치합니다(RedHat.Podman).'
    if ($DryRun) {
        Info '[dry-run] winget install --id RedHat.Podman -e --accept-source-agreements --accept-package-agreements'
    } else {
        & winget install --id RedHat.Podman -e --accept-source-agreements --accept-package-agreements
        Refresh-Path
        Add-KnownToolPaths
        if (-not (Test-Cmd 'podman')) {
            Die 3 'Podman 설치 후에도 podman 명령을 찾을 수 없습니다. 새 PowerShell 창을 열어 저장소 폴더에서 full-setup.bat 를 다시 실행하세요. 그래도 안 되면 Podman Desktop을 한 번 실행한 뒤 다시 시도하세요.'
        }
    }
}

# ------------------------------------------------------------- Podman 머신
Step '3/7 Podman 머신 확인 (init/start)'
if ($DryRun) {
    Info '[dry-run] 머신이 없으면 podman machine init --cpus 4 --memory 8192 --disk-size 60, 중지 상태면 podman machine start'
} else {
    & podman machine inspect *> $null
    if ($LASTEXITCODE -ne 0) {
        Info 'Podman 머신이 없어 새로 만듭니다(CPU 4, 메모리 8GB, 디스크 60GB).'
        & podman machine init --cpus 4 --memory 8192 --disk-size 60
        if ($LASTEXITCODE -ne 0) {
            Die 3 'podman machine init에 실패했습니다. WSL2 상태(wsl --status)와 가상화 활성화(BIOS/UEFI)를 확인한 뒤 다시 실행하세요.'
        }
    } else {
        Info '기존 Podman 머신 사용'
    }
    & podman info *> $null
    if ($LASTEXITCODE -ne 0) {
        Info 'Podman 머신을 시작합니다.'
        & podman machine start
        & podman info *> $null
        if ($LASTEXITCODE -ne 0) {
            Die 3 'Podman 머신이 시작되지 않았습니다. "podman machine start" 출력과 WSL2 상태를 확인하세요.'
        }
    } else {
        Info 'Podman 머신 이미 실행 중'
    }
    # Elasticsearch용 커널 설정(머신 안). 실패해도 기동은 시도한다.
    & podman machine ssh 'sudo sysctl -w vm.max_map_count=262144' *> $null
    if ($LASTEXITCODE -ne 0) {
        Warn '머신 안 vm.max_map_count 설정에 실패했습니다. Elasticsearch가 기동하지 못하면 수동 실행: podman machine ssh "sudo sysctl -w vm.max_map_count=262144"'
    }
}

# ------------------------------------------------------- compose 제공자 확인
Step '4/7 compose 제공자 확인'
$Compose = $null
function Test-PodmanCompose {
    if (-not (Test-Cmd 'podman')) { return $false }
    & podman compose version *> $null
    return ($LASTEXITCODE -eq 0)
}
if (Test-PodmanCompose) {
    $Compose = @('podman', 'compose')
    Info 'podman compose 사용'
} elseif (Test-Cmd 'podman-compose') {
    $Compose = @('podman-compose')
    Info 'podman-compose 사용'
} elseif ($DryRun) {
    Info '[dry-run] compose 제공자가 없으면 winget으로 Docker.DockerCompose를 설치합니다.'
    $Compose = @('podman', 'compose')
} else {
    if (-not (Test-Cmd 'winget')) {
        Die 4 'compose 제공자가 없고 winget도 없습니다. docker-compose 또는 podman-compose를 설치한 뒤 다시 실행하세요.'
    }
    Info 'compose 제공자가 없어 winget으로 docker-compose를 설치합니다(Docker.DockerCompose).'
    & winget install --id Docker.DockerCompose -e --accept-source-agreements --accept-package-agreements
    Refresh-Path
    Add-KnownToolPaths
    if (Test-PodmanCompose) {
        $Compose = @('podman', 'compose')
    } elseif (Test-Cmd 'podman-compose') {
        $Compose = @('podman-compose')
    } else {
        Die 4 'compose 제공자를 준비하지 못했습니다. 새 PowerShell 창을 열어 저장소 폴더에서 "podman compose version" 이 동작하는지 확인하고, 안 되면 docker-compose/podman-compose를 직접 설치한 뒤 full-setup.bat 를 다시 실행하세요.'
    }
}
function Invoke-Compose {
    param([string[]]$ComposeArgs)
    # Out-Host로 흘려보내지 않으면 명령 출력이 반환값에 섞인다.
    if ($Compose.Count -gt 1) {
        & $Compose[0] $Compose[1] -f $ComposeFile --env-file $EnvFile @ComposeArgs | Out-Host
    } else {
        & $Compose[0] -f $ComposeFile --env-file $EnvFile @ComposeArgs | Out-Host
    }
    return $LASTEXITCODE
}

# ------------------------------------------------------------- 비밀값 / .env
Step "5/7 비밀값과 $EnvFile 준비"
if (Test-Path '.gitignore') {
    $gi = Get-Content '.gitignore' -Raw
    if ($gi -notmatch '(?m)^\.env\*\r?$' -and $gi -notmatch '(?m)^deploy/compose/\.env\r?$') {
        Warn '.gitignore에 .env 차단 규칙이 없어 추가합니다.'
        if (-not $DryRun) { Add-Content '.gitignore' "`n# full-setup generated secrets`n.env*`n!.env.example`n!**/.env.example" }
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
function Write-Utf8NoBom($Path, $Text) {
    # compose 파서가 BOM/CR에 민감하므로 BOM 없는 UTF-8 + LF로 쓴다.
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText((Join-Path $RootDir $Path), ($Text -replace "`r`n", "`n"), $enc)
}
function Get-EnvValue($Text, $Key) {
    if ($Text -match "(?m)^$Key=(.*)$") { return $Matches[1].Trim() }
    return ''
}

$RequiredKeys = @('POSTGRES_PASSWORD', 'REDIS_PASSWORD', 'ES_PASSWORD', 'MINIO_ROOT_USER',
    'MINIO_ROOT_PASSWORD', 'CMS_AUTH_PASSWORD_PEPPER', 'CMS_STORAGE_SIGNED_URL_SECRET',
    'AUTH_SECRET', 'CMS_BOOTSTRAP_ADMIN_PASSWORD')
$NewAdminPassword = ''
$AdminUserid = 'admin'
if ($DryRun) {
    if (Test-Path $EnvFile) {
        Info "[dry-run] 기존 $EnvFile 유지, 비어 있는 필수 키만 생성해 채웁니다."
    } else {
        Info "[dry-run] $EnvFile 를 새로 만들고 비밀값을 자동 생성합니다."
    }
} else {
    $envText = ''
    if (Test-Path $EnvFile) {
        $envText = [System.IO.File]::ReadAllText((Join-Path $RootDir $EnvFile))
        Info "기존 $EnvFile 유지(값은 덮어쓰지 않음)"
    } else {
        $envText = "# Sunset CMS full-setup 자동 생성 파일. 커밋 금지, 외부 공유 금지.`nPOSTGRES_USER=cms_user`nCMS_BOOTSTRAP_ADMIN_USERID=admin`n"
        Info "$EnvFile 새로 생성"
    }
    foreach ($key in $RequiredKeys) {
        if ((Get-EnvValue $envText $key) -ne '') { continue }
        if ($key -eq 'MINIO_ROOT_USER') {
            $value = 'sunsetadmin'
        } elseif ($key -eq 'CMS_BOOTSTRAP_ADMIN_PASSWORD') {
            $value = New-AdminPassword
            $NewAdminPassword = $value
        } else {
            $value = New-HexSecret 32
        }
        if ($envText -match "(?m)^$key=.*$") {
            $envText = $envText -replace "(?m)^$key=.*$", "$key=$value"
        } else {
            if (-not $envText.EndsWith("`n")) { $envText += "`n" }
            $envText += "$key=$value`n"
        }
        Info "$key 자동 생성"
    }
    if ($envText -notmatch '(?m)^POSTGRES_USER=') { $envText += "POSTGRES_USER=cms_user`n" }
    if ($envText -notmatch '(?m)^CMS_BOOTSTRAP_ADMIN_USERID=') { $envText += "CMS_BOOTSTRAP_ADMIN_USERID=admin`n" }
    try {
        Write-Utf8NoBom $EnvFile $envText
    } catch {
        Die 5 "$EnvFile 를 쓰지 못했습니다: $($_.Exception.Message) 폴더 쓰기 권한을 확인하세요."
    }
    $AdminUserid = Get-EnvValue $envText 'CMS_BOOTSTRAP_ADMIN_USERID'
    if ($AdminUserid -eq '') { $AdminUserid = 'admin' }
    if ($NewAdminPassword -ne '') {
        $adminText = @(
            'Sunset CMS 최초 관리자 계정 (full-setup 자동 생성)'
            '관리자 포털: http://localhost:3001'
            '공개 사이트: http://localhost:3000'
            "아이디: $AdminUserid"
            "비밀번호: $NewAdminPassword"
            '주의: 첫 로그인 시 비밀번호 변경이 강제됩니다. 변경 후 이 파일과'
            "      $EnvFile 의 CMS_BOOTSTRAP_ADMIN_PASSWORD 를 삭제하세요."
        ) -join "`n"
        try {
            Write-Utf8NoBom $AdminFile ($adminText + "`n")
        } catch {
            Die 5 "$AdminFile 를 쓰지 못했습니다: $($_.Exception.Message)"
        }
    }
}

# ------------------------------------------------------------ 빌드와 기동
Step '6/7 이미지 빌드와 전체 스택 기동 (처음에는 수 분 걸릴 수 있습니다)'
Info '서비스: postgres, redis, elasticsearch, minio(Silo), api-author, api-publish, worker, fe-author, fe-publish'
if ($DryRun) {
    Info "[dry-run] $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile up -d --build"
} else {
    $code = Invoke-Compose @('up', '-d', '--build')
    if ($code -ne 0) {
        Die 6 "빌드/기동에 실패했습니다(종료 코드 $code). 로그 확인: 새 PowerShell 창을 열어 저장소 폴더로 이동한 뒤 $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile logs --tail 100 을 실행하세요. (포트 3000/3001/8081/8082 사용 여부와 Podman 머신 메모리 8GB 이상인지 확인하세요)"
    }
}

# ---------------------------------------------------------------- 헬스체크
Step "7/7 헬스체크와 DB 마이그레이션·최초 관리자 확인 (최대 ${HealthTimeout}초)"
$urls = @(
    'http://127.0.0.1:8081/actuator/health/liveness',
    'http://127.0.0.1:8082/actuator/health/liveness',
    'http://localhost:3001/api/health',
    'http://localhost:3000/api/health'
)
if ($DryRun) {
    Info '[dry-run] 백엔드(8081/8082)와 프론트(3001/3000) 헬스체크를 기다리고, Flyway 이력과 관리자 계정을 DB에서 확인합니다.'
} else {
    # 프록시 환경에서도 localhost 헬스체크가 프록시를 타지 않게 한다.
    if ($env:NO_PROXY -notmatch 'localhost') { $env:NO_PROXY = "localhost,127.0.0.1,$env:NO_PROXY" }
    $deadline = (Get-Date).AddSeconds($HealthTimeout)
    foreach ($url in $urls) {
        $ok = $false
        while (-not $ok) {
            try {
                $resp = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5
                if ($resp.StatusCode -eq 200) { $ok = $true }
            } catch {
                if ((Get-Date) -ge $deadline) {
                    Die 7 "헬스체크 시간 초과: $url 이 응답하지 않습니다. 상태 확인: 새 PowerShell 창을 열어 저장소 폴더로 이동한 뒤 $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile ps 와 logs --tail 100 을 실행하세요. Podman 머신 메모리와 vm.max_map_count를 확인하세요."
                }
                Start-Sleep -Seconds 5
            }
        }
        Info "정상: $url"
    }

    $envText = [System.IO.File]::ReadAllText((Join-Path $RootDir $EnvFile))
    $pgUser = Get-EnvValue $envText 'POSTGRES_USER'
    if ($pgUser -eq '') { $pgUser = 'cms_user' }
    function Invoke-Psql($Query) {
        if ($Compose.Count -gt 1) {
            $out = & $Compose[0] $Compose[1] -f $ComposeFile --env-file $EnvFile exec -T postgres psql -U $pgUser -d sunset-cms -tAc $Query 2>$null
        } else {
            $out = & $Compose[0] -f $ComposeFile --env-file $EnvFile exec -T postgres psql -U $pgUser -d sunset-cms -tAc $Query 2>$null
        }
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
        Die 8 "최초 관리자 계정($AdminUserid)을 확인하지 못했습니다(조회 결과: $admins). cms_user가 이미 있으면 부트스트랩은 건너뛰어집니다. 기존 계정으로 로그인하거나, 초기화하려면 볼륨 삭제 후 재실행하세요(데이터 삭제 주의)."
    }
    Info "최초 관리자 계정 확인: $AdminUserid (SUPER_ADMIN)"
}

# -------------------------------------------------------------------- 완료
Write-Host "`n============================================================"
Write-Host 'Sunset CMS 셋업 완료'
Write-Host '  공개 사이트 (publish): http://localhost:3000'
Write-Host '  관리자 포털 (author) : http://localhost:3001'
Write-Host "  관리자 아이디        : $AdminUserid"
if ($DryRun) {
    Write-Host "  관리자 비밀번호      : [dry-run] 최초 생성 시 1회만 화면에 표시되고 $AdminFile 에 저장됩니다."
} elseif ($NewAdminPassword -ne '') {
    Write-Host "  관리자 비밀번호      : $NewAdminPassword  (최초 1회만 표시)"
    Write-Host "  비밀번호 저장 파일   : $AdminFile (커밋 금지)"
} else {
    Write-Host "  관리자 비밀번호      : 기존 값 유지. 최초 생성 시 저장된 파일: $AdminFile"
}
Write-Host "  첫 로그인 시 비밀번호 변경이 강제됩니다. 변경 후 $AdminFile 와"
Write-Host "  $EnvFile 의 CMS_BOOTSTRAP_ADMIN_PASSWORD 를 삭제하세요."
Write-Host "  종료: $($Compose -join ' ') -f $ComposeFile --env-file $EnvFile down"
Write-Host '============================================================'
exit 0
