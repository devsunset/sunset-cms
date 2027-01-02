# SUNSET CMS 모듈별 반영 (Windows)
#
# git pull 로 받은 변경을, 구동 중인 스택을 내리지 않고 모듈별로 반영한다.
# 데이터(볼륨)와 비밀값(deploy/compose/.env)은 건드리지 않는다.
# 초기화 설치가 필요하면 루트의 install.bat 를 쓴다.
#
# 사용법 (저장소 루트에서):
#   run_deploy\deploy-module.bat <모듈...> [-Pull] [-DryRun]
#   run_deploy\deploy-module.bat -List
#
# 모듈:
#   api-author api-publish worker fe-author fe-publish
#       해당 이미지만 다시 빌드하고 그 컨테이너만 교체한다.
#       빌드가 실패하면 기존 컨테이너는 그대로 둔다.
#   publish-proxy
#       nginx 이미지를 다시 빌드하고 컨테이너를 교체한다.
#       Containerfile.nginx 자체가 바뀐 경우에 쓴다.
#   nginx
#       deploy/nginx 설정 파일만 실행 중 컨테이너에 복사해
#       렌더링·검증 후 reload 한다. 중단 없이 반영된다.
#       검증에 실패하면 이전 설정을 되돌리고 reload 하지 않는다.
#   backend   api-author + api-publish + worker
#   frontend  fe-author + fe-publish
#   all       앱 모듈 전부 재빌드·교체 + nginx 설정 reload
#   changed   직전 커밋(HEAD@{1}) 대비 변경 파일로 모듈을 자동 판정
#
# 반영 순서는 항상 api-author(Flyway 마이그레이션)부터다.
# 옵션:
#   -Pull     반영 전에 git pull --ff-only 를 먼저 실행한다.
#   -DryRun   실행할 명령만 출력하고 아무것도 바꾸지 않는다.
#   -List     모듈 목록을 출력한다.
[CmdletBinding()]
param(
    [Parameter(Position = 0, ValueFromRemainingArguments = $true)]
    [string[]]$Targets,
    [switch]$Pull,
    [switch]$DryRun,
    [switch]$List
)

$ErrorActionPreference = 'Continue'
Set-Location (Split-Path -Parent $PSScriptRoot)

$ComposeFile = 'deploy/compose/compose.yaml'
$EnvFile = 'deploy/compose/.env'
# 반영 순서. api-author가 Flyway 마이그레이션을 적용하므로 항상 먼저다.
$Order = @('api-author', 'api-publish', 'worker', 'fe-author', 'fe-publish', 'publish-proxy', 'nginx')

function Info([string]$Message) { Write-Host "[deploy-module] $Message" }
function Warn([string]$Message) { Write-Host "[deploy-module] 경고: $Message" }
function Die([string]$Message) {
    Write-Host "[deploy-module] 오류: $Message"
    exit 1
}

function Invoke-Step {
    param([string[]]$Command)
    if ($DryRun) {
        Write-Host "[dry-run] $($Command -join ' ')"
        return 0
    }
    $exe = $Command[0]
    $rest = @($Command | Select-Object -Skip 1)
    & $exe @rest | Out-Host
    return $LASTEXITCODE
}

# 모듈별 이미지 빌드 사양. install과 같은 Containerfile·빌드 인자를 쓴다.
$BuildSpecs = @{
    'api-author'    = @{ File = 'deploy/container/Containerfile.backend';  Args = @('MODULE=cms-api-author', 'PORT=8081') }
    'api-publish'   = @{ File = 'deploy/container/Containerfile.backend';  Args = @('MODULE=cms-api-publish', 'PORT=8082') }
    'worker'        = @{ File = 'deploy/container/Containerfile.backend';  Args = @('MODULE=cms-worker', 'PORT=8093') }
    'fe-author'     = @{ File = 'deploy/container/Containerfile.frontend'; Args = @('APP=cms-author', 'PORT=3001') }
    'fe-publish'    = @{ File = 'deploy/container/Containerfile.frontend'; Args = @('APP=cms-publish', 'PORT=3000') }
    'publish-proxy' = @{ File = 'deploy/container/Containerfile.nginx';    Args = @() }
}

# 직전 커밋 대비 변경 파일로 반영할 모듈을 판정한다.
function Get-ChangedTargets {
    $files = & git diff --name-only 'HEAD@{1}' HEAD 2>$null
    if ($LASTEXITCODE -ne 0) {
        $files = & git diff --name-only 'HEAD~1' HEAD 2>$null
    }
    if ($LASTEXITCODE -ne 0) {
        Die 'changed 판정에 필요한 직전 커밋이 없습니다. 모듈을 직접 지정하세요.'
    }
    if (-not $files) {
        Info '직전 커밋 대비 변경 파일이 없습니다(changed 기여 없음).'
        return @()
    }
    $found = @()
    foreach ($f in $files) {
        switch -Wildcard ($f) {
            'backend/cms-api-author/*'   { $found += 'api-author' }
            'backend/cms-api-publish/*'  { $found += 'api-publish' }
            'backend/cms-worker/*'       { $found += 'worker' }
            'backend/*'                  { $found += @('api-author', 'api-publish', 'worker') }
            'frontend/apps/cms-author/*'  { $found += 'fe-author' }
            'frontend/apps/cms-publish/*' { $found += 'fe-publish' }
            'frontend/*'                 { $found += @('fe-author', 'fe-publish') }
            'deploy/nginx/*'             { $found += 'nginx' }
            'deploy/container/Containerfile.backend'  { $found += @('api-author', 'api-publish', 'worker') }
            'deploy/container/Containerfile.frontend' { $found += @('fe-author', 'fe-publish') }
            'deploy/container/Containerfile.nginx'    { $found += 'publish-proxy' }
            'deploy/compose/*'           { $found += @('api-author', 'api-publish', 'worker', 'fe-author', 'fe-publish', 'publish-proxy') }
            default { } # 문서 등 런타임과 무관한 변경은 반영 대상이 아니다.
        }
    }
    # changed가 기여한 대상이 없어도 명시 대상과의 합집합으로 진행한다.
    return $found
}

# ------------------------------------------------------------ 인자 처리
if ($List) {
    Write-Host 'api-author api-publish worker fe-author fe-publish publish-proxy nginx backend frontend all changed'
    exit 0
}

$expanded = @()
$wantChanged = $false
$explicitNginx = $false
foreach ($target in @($Targets)) {
    switch ($target) {
        '-DryRun' { $script:DryRun = $true }
        '-Pull'   { $script:Pull = $true }
        '-List'   {
            Write-Host 'api-author api-publish worker fe-author fe-publish publish-proxy nginx backend frontend all changed'
            exit 0
        }
        { $_ -in @('api-author', 'api-publish', 'worker', 'fe-author', 'fe-publish', 'publish-proxy', 'nginx') } {
            $expanded += $target
            if ($target -in @('nginx', 'publish-proxy')) { $explicitNginx = $true }
        }
        'backend'  { $expanded += @('api-author', 'api-publish', 'worker') }
        'frontend' { $expanded += @('fe-author', 'fe-publish') }
        'all'      { $expanded += @('api-author', 'api-publish', 'worker', 'fe-author', 'fe-publish', 'nginx') }
        'changed'  { $wantChanged = $true }
        default    { Die "알 수 없는 모듈/옵션입니다: $target (-List 로 목록 확인)" }
    }
}

if ($expanded.Count -eq 0 -and -not $wantChanged) {
    Get-Content $PSCommandPath -TotalCount 31 |
        ForEach-Object { $_ -replace '^# ?', '' } | Write-Host
    exit 1
}

# -Pull이면 먼저 받아온 뒤 changed를 판정한다(합집합).
$machinePathEarly = [Environment]::GetEnvironmentVariable('Path', 'Machine')
$userPathEarly = [Environment]::GetEnvironmentVariable('Path', 'User')
$env:Path = "$env:Path;$machinePathEarly;$userPathEarly"
if ($Pull) {
    Info 'git pull --ff-only 실행'
    if ((Invoke-Step @('git', 'pull', '--ff-only')) -ne 0) {
        Die 'git pull에 실패했습니다. 로컬 변경·충돌을 먼저 해결하세요.'
    }
}
if ($wantChanged) {
    $expanded += @(Get-ChangedTargets)
}
if ($expanded.Count -eq 0) {
    Info '변경 파일 중 반영할 모듈이 없습니다(문서 등 런타임 무관 변경).'
    exit 0
}

# 중복 제거 + 반영 순서 정렬. publish-proxy를 재빌드하면 nginx reload는
# 중복이라 빼준다(새 컨테이너가 새 설정을 이미 포함한다).
$selected = @($Order | Where-Object { $expanded -contains $_ })
if ($selected -contains 'publish-proxy') {
    $selected = @($selected | Where-Object { $_ -ne 'nginx' })
}

# ------------------------------------------------------------ 사전 확인
# winget 설치 직후 등 PATH가 낡았을 수 있어 레지스트리 값과 합친다.
$machinePath = [Environment]::GetEnvironmentVariable('Path', 'Machine')
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
$env:Path = "$env:Path;$machinePath;$userPath"

$imageTag = 'latest'
if (Test-Path $EnvFile) {
    $tagLine = Get-Content $EnvFile |
        Where-Object { $_ -match '^IMAGE_TAG=' } | Select-Object -Last 1
    if ($tagLine) {
        $value = ($tagLine -replace '^IMAGE_TAG=', '').Trim().Trim('"').Trim("'")
        if ($value) { $imageTag = $value }
    }
} elseif (-not $DryRun) {
    Die "$EnvFile 가 없습니다. 먼저 install.bat 로 설치·기동한 뒤 사용하세요."
}

$script:Compose = @('podman', 'compose')
if (-not $DryRun) {
    if (-not (Get-Command 'podman' -ErrorAction SilentlyContinue)) {
        Die 'podman을 찾을 수 없습니다. 먼저 install.bat 로 설치하세요.'
    }
    & podman compose version *> $null
    if ($LASTEXITCODE -eq 0) {
        $script:Compose = @('podman', 'compose')
    } elseif (Get-Command 'podman-compose' -ErrorAction SilentlyContinue) {
        $script:Compose = @('podman-compose')
    } elseif (Get-Command 'docker-compose' -ErrorAction SilentlyContinue) {
        $script:Compose = @('docker-compose')
    } else {
        Die "compose 제공자가 없습니다. 'podman compose version'이 동작하는지 확인하세요."
    }
}

# install이 고른 구성(HA/스토리지/nginx)과 프로파일을 .env에서 읽어
# 같은 compose 조합으로 교체한다.
function Get-EnvValueLocal($Key) {
    if (-not (Test-Path $EnvFile)) { return '' }
    $lines = @(Get-Content $EnvFile | Where-Object { $_ -match "^$Key=" })
    if ($lines.Count -eq 0) { return '' }
    $value = ($lines[-1] -replace "^$Key=", '').Trim()
    if ($value.Length -ge 2 -and
        (($value.StartsWith('"') -and $value.EndsWith('"')) -or
         ($value.StartsWith("'") -and $value.EndsWith("'")))) {
        $value = $value.Substring(1, $value.Length - 2)
    }
    return $value
}
$script:ComposeFiles = @('-f', $ComposeFile)
if ((Get-EnvValueLocal 'CMS_DB_HA_ENABLED') -eq 'true') {
    $script:ComposeFiles += @('-f', 'deploy/compose/compose.ha.yaml')
}
if ((Get-EnvValueLocal 'CMS_STORAGE_TYPE') -eq 'server') {
    $script:ComposeFiles += @('-f', 'deploy/compose/compose.storage-server.yaml')
}
$nginxEnabled = Get-EnvValueLocal 'CMS_NGINX_ENABLED'
if ($nginxEnabled -eq 'false') {
    $script:ComposeFiles += @('-f', 'deploy/compose/compose.no-nginx.yaml')
}
$script:ProfileArgs = @()
$profilesCsv = Get-EnvValueLocal 'COMPOSE_PROFILES'
if (-not $profilesCsv -and -not (Test-Path $EnvFile)) {
    $profilesCsv = 'redis,search,storage,nginx'
} elseif (-not $profilesCsv -and
          -not (Get-Content $EnvFile | Where-Object { $_ -match '^COMPOSE_PROFILES=' })) {
    $derived = @()
    if ((Get-EnvValueLocal 'CMS_REDIS_ENABLED') -ne 'false') { $derived += 'redis' }
    if ((Get-EnvValueLocal 'CMS_SEARCH_ENGINE') -ne 'postgres') { $derived += 'search' }
    if ((Get-EnvValueLocal 'CMS_STORAGE_TYPE') -ne 'server') { $derived += 'storage' }
    if ($nginxEnabled -ne 'false') { $derived += 'nginx' }
    $profilesCsv = $derived -join ','
}
foreach ($profile in ($profilesCsv -split ',')) {
    if ($profile) { $script:ProfileArgs += @('--profile', $profile) }
}
if ($nginxEnabled -eq 'false') {
    if ($explicitNginx) {
        Die '이 설치는 nginx를 쓰지 않습니다(CMS_NGINX_ENABLED=false). nginx/publish-proxy 반영 대상이 없습니다.'
    }
    $selected = @($selected | Where-Object { $_ -notin @('nginx', 'publish-proxy') })
    if ($selected.Count -eq 0) {
        Info '반영할 모듈이 없습니다.'
        exit 0
    }
}

Info "반영 대상: $($selected -join ' ') (이미지 태그: $imageTag, 데이터·비밀값 유지)"
Info "compose 구성: $($script:ComposeFiles -join ' ') $($script:ProfileArgs -join ' ')"

# 컨테이너가 정상 기동했는지 기다린다. 헬스체크가 없는 모듈은
# running 상태만 확인한다.
function Get-ContainerName([string]$Service) {
    # compose 제공자마다 이름이 다르다(docker: sunset-cms-<svc>-1,
    # podman-compose: sunset-cms_<svc>_1). 라벨로 먼저 찾는다.
    if (-not $DryRun -and (Get-Command 'podman' -ErrorAction SilentlyContinue)) {
        $name = & podman ps -a --filter 'label=com.docker.compose.project=sunset-cms' `
            --filter "label=com.docker.compose.service=$Service" `
            --format '{{.Names}}' 2>$null | Select-Object -First 1
        if ($name) { return "$name".Trim() }
        foreach ($candidate in @("sunset-cms-$Service-1", "sunset-cms_${Service}_1")) {
            & podman container exists $candidate 2>$null
            if ($LASTEXITCODE -eq 0) { return $candidate }
        }
    }
    return "sunset-cms-$Service-1"
}
function Wait-Healthy([string]$Service) {
    $container = Get-ContainerName $Service
    if ($DryRun) {
        Write-Host "[dry-run] $container 기동·헬스 확인 (최대 240초)"
        return
    }
    $waited = 0
    while ($waited -lt 240) {
        $state = & podman inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}' $container 2>$null
        if ($LASTEXITCODE -ne 0 -or -not $state) { $state = 'missing ' }
        $state = "$state".Trim()
        if ($state -eq 'running healthy' -or $state -eq 'running') {
            Info "$Service 정상 기동 확인"
            return
        }
        if ($state -match '^(exited|dead|missing)') {
            Die "$Service 컨테이너가 기동하지 못했습니다($state). 로그 확인: podman logs $container"
        }
        Start-Sleep -Seconds 5
        $waited += 5
    }
    Die "$Service 헬스 확인 시간 초과. 로그 확인: podman logs $container"
}

# ------------------------------------------------------------ 모듈 반영
function Deploy-Module([string]$Service) {
    $spec = $BuildSpecs[$Service]
    $tag = "localhost/sunset-cms-${Service}:$imageTag"

    Info "$Service 이미지 빌드: $tag"
    $buildCmd = @('podman', 'build', '-f', $spec.File, '-t', $tag)
    foreach ($a in $spec.Args) { $buildCmd += @('--build-arg', $a) }
    $buildCmd += '.'
    if ((Invoke-Step $buildCmd) -ne 0) {
        Die "$Service 이미지 빌드에 실패했습니다. 기존 컨테이너는 그대로 유지됩니다."
    }

    Info "$Service 컨테이너 교체 (다른 모듈·데이터는 유지)"
    $upCmd = @($script:Compose) + $script:ComposeFiles + @('--env-file', $EnvFile) +
        $script:ProfileArgs + @('up', '-d', '--no-deps', '--force-recreate', $Service)
    if ((Invoke-Step $upCmd) -ne 0) {
        Die "$Service 컨테이너 교체에 실패했습니다. 스택 상태 확인: $($script:Compose -join ' ') $($script:ComposeFiles -join ' ') --env-file $EnvFile ps"
    }
    Wait-Healthy $Service
}

# nginx 설정만 무중단 reload로 반영한다.
function Reload-Nginx {
    $container = Get-ContainerName 'publish-proxy'
    Info 'nginx 설정 반영 (reload, 무중단)'
    if ($DryRun) {
        Write-Host "[dry-run] $container 설정 백업 -> deploy/nginx 파일 복사 -> 렌더링·검증 -> nginx -s reload -> 헬스 확인"
        return
    }
    $status = & podman inspect -f '{{.State.Status}}' $container 2>$null
    if ("$status".Trim() -ne 'running') {
        Die "$container 가 실행 중이 아닙니다. 먼저 스택을 기동하세요(install.bat 또는 compose up -d)."
    }

    # 검증 실패 시 되돌릴 수 있게 현재 설정을 컨테이너 안에 백업한다.
    & podman exec $container sh -c 'mkdir -p /tmp/nginx-backup && cp /etc/nginx/nginx.conf.template /etc/nginx/publish-locations.conf /etc/nginx/proxy-common.conf /tmp/nginx-backup/ && cp /usr/local/bin/publish-proxy-entrypoint /tmp/nginx-backup/' | Out-Host
    if ($LASTEXITCODE -ne 0) { Die 'nginx 설정 백업에 실패했습니다.' }

    foreach ($f in @('nginx.conf.template', 'publish-locations.conf', 'proxy-common.conf')) {
        & podman cp "deploy/nginx/$f" "${container}:/etc/nginx/$f" | Out-Host
        if ($LASTEXITCODE -ne 0) { Die "nginx 설정 복사에 실패했습니다: $f" }
    }
    & podman cp 'deploy/nginx/entrypoint.sh' "${container}:/usr/local/bin/publish-proxy-entrypoint" | Out-Host
    if ($LASTEXITCODE -ne 0) { Die 'nginx entrypoint 복사에 실패했습니다.' }

    # 렌더링 + nginx -t 검증. 실패하면 이전 설정을 복원하고 reload 하지 않는다.
    & podman exec $container sh /usr/local/bin/publish-proxy-entrypoint --render-only | Out-Host
    if ($LASTEXITCODE -ne 0) {
        Warn '새 nginx 설정 검증에 실패해 이전 설정을 복원합니다. 실행 중인 nginx는 그대로입니다.'
        & podman exec $container sh -c 'cp /tmp/nginx-backup/nginx.conf.template /tmp/nginx-backup/publish-locations.conf /tmp/nginx-backup/proxy-common.conf /etc/nginx/ && cp /tmp/nginx-backup/publish-proxy-entrypoint /usr/local/bin/publish-proxy-entrypoint && sh /usr/local/bin/publish-proxy-entrypoint --render-only' | Out-Host
        if ($LASTEXITCODE -ne 0) {
            Warn '이전 설정 복원 렌더링도 실패했습니다. 컨테이너 재시작이 필요할 수 있습니다.'
        }
        Die 'nginx 설정 반영을 중단했습니다. 위 검증 오류를 고친 뒤 다시 실행하세요.'
    }

    & podman exec $container nginx -p /tmp/ -c /tmp/nginx.conf -e /dev/stderr -s reload | Out-Host
    if ($LASTEXITCODE -ne 0) {
        Die "nginx reload에 실패했습니다. 로그 확인: podman logs $container"
    }
    & podman exec $container sh -c 'wget -qO- "http://127.0.0.1:${NGINX_LISTEN_PORT:-8080}/nginx-health" | grep -q ok' | Out-Host
    if ($LASTEXITCODE -ne 0) {
        Die "nginx reload 후 헬스 확인에 실패했습니다. 로그 확인: podman logs $container"
    }
    Info 'nginx 설정 반영 완료 (reload)'
}

foreach ($m in $selected) {
    if ($m -eq 'nginx') { Reload-Nginx } else { Deploy-Module $m }
}

# 빌드할 때마다 쌓이는 dangling 이미지(<none>:<none>)만 정리한다.
# 사용 중 이미지는 건드리지 않으며(-a 사용 금지), 실패해도 반영은 성공이다.
Info 'dangling 이미지 정리 중 (podman image prune -f)'
if ($DryRun) {
    Write-Host '[dry-run] podman image prune -f'
} else {
    & podman image prune -f | Out-Null
    foreach ($img in @(& podman images -f dangling=true -q 2>$null)) {
        if ($img -and -not @(& podman ps -a --filter "ancestor=$img" -q 2>$null)) {
            & podman rmi -f $img *> $null
        }
    }
}

Info "완료: $($selected -join ' ')"
