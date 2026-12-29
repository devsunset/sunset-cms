@echo off
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion

rem ==========================================================
rem SUNSET CMS one-shot runner (Windows)
rem - Starts infra via podman compose (skip if already running)
rem - Rebuilds & runs backend (author/publish/worker) in new CMD windows (bootJar + java -jar)
rem - Frontend (default): npm install, next build, then next start
rem - Frontend (arg dev):  local_exec.bat dev → next dev only (HMR), next build 생략
rem - If services are already running, skip build/start for that service (ports: BE 8081/8082/8093, FE 3001/3000)
rem ==========================================================

cd /d "%~dp0"

set "FRONTEND_MODE=start"
if /I "%~1"=="dev" (
  set "FRONTEND_MODE=dev"
) else if not "%~1"=="" (
  echo WARN: unknown argument "%~1". Expected nothing ^(build+start^) or "dev". Using build+start.
)

if "%FRONTEND_MODE%"=="dev" (
  echo - Frontend mode: dev ^(next dev^)
) else (
  echo - Frontend mode: build + next start
)

echo.
echo [1/6] Checking Podman infra (podman compose)...
call ::EnsurePodmanInfra || exit /b 1

echo.
echo [1.5/6] Loading backend env (.env)...
call ::LoadBackendEnv || exit /b 1

echo.
echo [1.7/6] Waiting infra to be ready...
call ::WaitForInfraReady || exit /b 1

echo.
echo [2/6] Checking running services (by port)...
call ::LoadListeningPorts || exit /b 1
call ::IsPortListeningCached 8081 && set "RUN_AUTHOR_BE=1" || set "RUN_AUTHOR_BE=0"
call ::IsPortListeningCached 8082 && set "RUN_PUBLISH_BE=1" || set "RUN_PUBLISH_BE=0"
call ::IsPortListeningCached 8093 && set "RUN_WORKER_BE=1" || set "RUN_WORKER_BE=0"
call ::IsPortListeningCached 3001 && set "RUN_AUTHOR_FE=1" || set "RUN_AUTHOR_FE=0"
call ::IsPortListeningCached 3000 && set "RUN_PUBLISH_FE=1" || set "RUN_PUBLISH_FE=0"
rem Do NOT kill listening FE ports here. Killing one app would otherwise tear down the other
rem (e.g. author stopped manually then script run would kill publish on 3000). To force a
rem clean Next build, stop the process on that port first, then re-run this script.

if "%RUN_AUTHOR_BE%"=="1" (echo - backend author 8081: running, skip) else (echo - backend author 8081: not running)
if "%RUN_PUBLISH_BE%"=="1" (echo - backend publish 8082: running, skip) else (echo - backend publish 8082: not running)
if "%RUN_WORKER_BE%"=="1" (echo - backend worker 8093: running, skip) else (echo - backend worker 8093: not running)
if "%RUN_AUTHOR_FE%"=="1" (echo - frontend author 3001: running, skip) else (echo - frontend author 3001: not running)
if "%RUN_PUBLISH_FE%"=="1" (echo - frontend publish 3000: running, skip) else (echo - frontend publish 3000: not running)

echo.
echo [3/6] Building backend (missing only)...
call ::BuildBackend || exit /b 1

echo.
echo [4/6] Starting backend (missing only)...
call ::StartBackend || exit /b 1

echo.
if "%FRONTEND_MODE%"=="dev" (
  echo [5/6] Frontend dependencies ^(dev: next build skipped^)...
) else (
  echo [5/6] Frontend dependencies and next build ^(missing FE only^)...
)
call ::BuildFrontend || exit /b 1

echo.
if "%FRONTEND_MODE%"=="dev" (
  echo [6/6] Starting frontend dev servers ^(next dev, missing only^)...
) else (
  echo [6/6] Starting frontend ^(next start, missing only^)...
)
call ::StartFrontend || exit /b 1

echo.
echo Done.
exit /b 0

rem -------------------------
rem Functions
rem -------------------------

:EnsurePodmanInfra
set "COMPOSE_FILE=%CD%\deploy\compose\compose.yaml"
set "COMPOSE_ENV=%CD%\deploy\compose\.env"
if not exist "%COMPOSE_FILE%" (
  echo ERROR: compose.yaml not found at "%COMPOSE_FILE%"
  exit /b 1
)

podman --version >NUL 2>NUL
if errorlevel 1 (
  echo ERROR: Podman not installed or not in PATH.
  echo - Install Podman Desktop and ensure 'podman' command works.
  exit /b 1
)

rem We use fixed container_name in compose. If containers already exist,
rem do NOT attempt to recreate them (will cause name conflicts). Start them instead.
set "C1=sunset-cms-postgres-1"
set "C2=sunset-cms-minio-1"
set "C3=sunset-cms-elasticsearch-1"
set "C4=sunset-cms-redis-1"

set /a EXIST_COUNT=0
call ::ContainerExists "%C1%" && set /a EXIST_COUNT+=1
call ::ContainerExists "%C2%" && set /a EXIST_COUNT+=1
call ::ContainerExists "%C3%" && set /a EXIST_COUNT+=1
call ::ContainerExists "%C4%" && set /a EXIST_COUNT+=1

if %EXIST_COUNT% EQU 4 (
  echo Podman containers already exist. Ensuring they are running...
  call ::EnsureContainerRunning "%C1%" || exit /b 1
  call ::EnsureContainerRunning "%C2%" || exit /b 1
  call ::EnsureContainerRunning "%C3%" || exit /b 1
  call ::EnsureContainerRunning "%C4%" || exit /b 1
  exit /b 0
)

echo Starting infra via podman compose...
podman compose -f "%COMPOSE_FILE%" --env-file "%COMPOSE_ENV%" up -d postgres redis elasticsearch minio
if errorlevel 1 (
  echo ERROR: podman compose up failed.
  exit /b 1
)
exit /b 0

:ContainerExists
set "NAME=%~1"
podman inspect "%NAME%" >NUL 2>NUL
if errorlevel 1 ( exit /b 1 ) else ( exit /b 0 )

:EnsureContainerRunning
set "NAME=%~1"
for /f "usebackq delims=" %%R in (`podman inspect -f "{{.State.Running}}" "%NAME%" 2^>NUL`) do (
  if /I "%%R"=="true" (
    echo - %NAME% already running
    exit /b 0
  )
)
echo - Starting %NAME%
podman start "%NAME%" >NUL
if errorlevel 1 (
  echo ERROR: failed to start %NAME%
  exit /b 1
)
exit /b 0

rem Load backend\.env (all KEY=VALUE pairs). No secret defaults exist:
rem copy backend\.env.example to backend\.env and fill real values first.
:LoadBackendEnv
set "BACKEND_ENV=%CD%\backend\.env"
if not exist "%BACKEND_ENV%" (
  echo ERROR: backend\.env not found. Copy backend\.env.example to backend\.env and fill values.
  exit /b 1
)
for /f "usebackq tokens=1,* delims==" %%A in ("%BACKEND_ENV%") do (
  set "K=%%A"
  if not "!K!"=="" if /I not "!K:~0,1!"=="#" set "%%A=%%B"
)
if not defined SPRING_PROFILES_ACTIVE set "SPRING_PROFILES_ACTIVE=local"
for %%V in (POSTGRES_PASSWORD REDIS_PASSWORD ES_PASSWORD MINIO_ROOT_USER MINIO_ROOT_PASSWORD CMS_AUTH_PASSWORD_PEPPER CMS_STORAGE_SIGNED_URL_SECRET AUTH_SECRET) do (
  if not defined %%V (
    echo ERROR: %%V is not set in backend\.env
    exit /b 1
  )
)
rem Frontend local defaults (non-secret). AUTH_SECRET comes from backend\.env.
if not defined AUTHOR_API_URL set "AUTHOR_API_URL=http://localhost:8081"
if not defined PUBLISH_API_URL set "PUBLISH_API_URL=http://localhost:8082"
if not defined AUTH_URL set "AUTH_URL=http://localhost:3001"
if not defined NEXT_PUBLIC_CMS_SHELL set "NEXT_PUBLIC_CMS_SHELL=author"
if not defined NEXT_PUBLIC_PATH_SUFFIX set "NEXT_PUBLIC_PATH_SUFFIX=.html"
echo - SPRING_PROFILES_ACTIVE=%SPRING_PROFILES_ACTIVE%
echo - backend\.env loaded (secret values are not printed)
exit /b 0

:WaitForInfraReady
rem Some images (especially Elasticsearch) need warm-up time.
rem If Spring Boot starts too early, it can fail with "Connection refused".
call ::WaitForPort 5432 "PostgreSQL 5432" 120 || exit /b 1
call ::WaitForPort 6379 "Redis 6379" 120 || exit /b 1
call ::WaitForPort 9000 "MinIO 9000" 180 || exit /b 1
call ::WaitForPort 9200 "Elasticsearch 9200" 240 || exit /b 1
call ::WaitForElasticsearch 240 || exit /b 1
exit /b 0

:WaitForPort
set "PORT=%~1"
set "LABEL=%~2"
set "TIMEOUT_SEC=%~3"
set "ELAPSED=0"
:WaitForPort_Loop
call ::IsPortListening %PORT% && (
  echo - %LABEL% ready
  exit /b 0
)
if %ELAPSED% GEQ %TIMEOUT_SEC% (
  echo ERROR: timeout waiting for %LABEL%
  exit /b 1
)
set /a ELAPSED+=2
timeout /t 2 /nobreak >NUL
goto :WaitForPort_Loop

:WaitForElasticsearch
set "TIMEOUT_SEC=%~1"
set "ELAPSED=0"
:WaitForEs_Loop
powershell -NoProfile -Command ^
  "try { $pair = ('elastic:{0}' -f $env:ES_PASSWORD); $b64=[Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes($pair)); $h=@{Authorization=('Basic ' + $b64)}; $r=Invoke-WebRequest -UseBasicParsing -Headers $h -Uri 'http://localhost:9200/_cluster/health' -TimeoutSec 3; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if %ERRORLEVEL% EQU 0 (
  echo - Elasticsearch health OK
  exit /b 0
)
if %ELAPSED% GEQ %TIMEOUT_SEC% (
  echo ERROR: timeout waiting for Elasticsearch health
  exit /b 1
)
set /a ELAPSED+=3
timeout /t 3 /nobreak >NUL
goto :WaitForEs_Loop

:IsPortListening
set "PORT=%~1"
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort %PORT% -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
exit /b %ERRORLEVEL%

:BuildBackend
rem If author/publish/worker backend are all already running, skip build.
if "%RUN_AUTHOR_BE%"=="1" if "%RUN_PUBLISH_BE%"=="1" if "%RUN_WORKER_BE%"=="1" exit /b 0

set "BACKEND_DIR=%CD%\backend"
if not exist "%BACKEND_DIR%\gradlew.bat" (
  echo ERROR: gradlew.bat not found in backend.
  exit /b 1
)

pushd "%BACKEND_DIR%"
set "BTASKS="
if "%RUN_AUTHOR_BE%"=="0" set "BTASKS=%BTASKS% :cms-api-author:bootJar"
if "%RUN_PUBLISH_BE%"=="0" set "BTASKS=%BTASKS% :cms-api-publish:bootJar"
if "%RUN_WORKER_BE%"=="0" set "BTASKS=%BTASKS% :cms-worker:bootJar"
call gradlew.bat -q %BTASKS%
set "ERR=%ERRORLEVEL%"
popd
if not "%ERR%"=="0" (
  echo ERROR: backend build failed.
  exit /b 1
)
exit /b 0

:StartBackend
rem If author/publish/worker backend are all already running, skip start.
if "%RUN_AUTHOR_BE%"=="1" if "%RUN_PUBLISH_BE%"=="1" if "%RUN_WORKER_BE%"=="1" exit /b 0

set "AUTHOR_JAR="
set "PUBLISH_JAR="
set "WORKER_JAR="

rem Spring Boot는 fat JAR와 -plain.jar(라이브러리용)를 둘 다 둘 수 있음. dir 정렬상 -plain이 먼저 나와 java -jar 실패하므로 plain 제외.
for /f "usebackq delims=" %%F in (`dir /b /a:-d "%CD%\backend\cms-api-author\build\libs\*.jar" 2^>NUL ^| findstr /v /i /c:"-plain"`) do (
  if not defined AUTHOR_JAR set "AUTHOR_JAR=%CD%\backend\cms-api-author\build\libs\%%F"
)
for /f "usebackq delims=" %%F in (`dir /b /a:-d "%CD%\backend\cms-api-publish\build\libs\*.jar" 2^>NUL ^| findstr /v /i /c:"-plain"`) do (
  if not defined PUBLISH_JAR set "PUBLISH_JAR=%CD%\backend\cms-api-publish\build\libs\%%F"
)
for /f "usebackq delims=" %%F in (`dir /b /a:-d "%CD%\backend\cms-worker\build\libs\*.jar" 2^>NUL ^| findstr /v /i /c:"-plain"`) do (
  if not defined WORKER_JAR set "WORKER_JAR=%CD%\backend\cms-worker\build\libs\%%F"
)

if "%RUN_AUTHOR_BE%"=="0" if "%AUTHOR_JAR%"=="" (
  echo ERROR: Author bootJar not found under backend\cms-api-author\build\libs
  exit /b 1
)
if "%RUN_PUBLISH_BE%"=="0" if "%PUBLISH_JAR%"=="" (
  echo ERROR: Publish bootJar not found under backend\cms-api-publish\build\libs
  exit /b 1
)
if "%RUN_WORKER_BE%"=="0" if "%WORKER_JAR%"=="" (
  echo ERROR: Worker bootJar not found under backend\cms-worker\build\libs
  exit /b 1
)

rem UTF-8 code page so Korean logs display correctly; Java uses UTF-8 for console output
if "%RUN_AUTHOR_BE%"=="0" (
  start "sunset-cms-author-8081" cmd /k chcp 65001 ^>nul ^& cd /d "%CD%\backend" ^& set "SPRING_PROFILES_ACTIVE=%SPRING_PROFILES_ACTIVE%" ^& java -Dfile.encoding=UTF-8 -jar "%AUTHOR_JAR%"
)
if "%RUN_PUBLISH_BE%"=="0" (
  start "sunset-cms-publish-8082" cmd /k chcp 65001 ^>nul ^& cd /d "%CD%\backend" ^& set "SPRING_PROFILES_ACTIVE=%SPRING_PROFILES_ACTIVE%" ^& java -Dfile.encoding=UTF-8 -jar "%PUBLISH_JAR%"
)
if "%RUN_WORKER_BE%"=="0" (
  start "sunset-cms-worker" cmd /k chcp 65001 ^>nul ^& cd /d "%CD%\backend" ^& set "SPRING_PROFILES_ACTIVE=%SPRING_PROFILES_ACTIVE%" ^& java -Dfile.encoding=UTF-8 -jar "%WORKER_JAR%"
)
exit /b 0

:BuildFrontend
rem If both author/publish frontend are already running, skip.
rem FRONTEND_MODE=start: 기동 대상 앱만 next build. FRONTEND_MODE=dev: next build 생략.
if "%RUN_AUTHOR_FE%"=="1" if "%RUN_PUBLISH_FE%"=="1" exit /b 0

set "FRONTEND_DIR=%CD%\frontend"
if not exist "%FRONTEND_DIR%\package.json" (
  echo ERROR: frontend\package.json not found.
  exit /b 1
)
pushd "%FRONTEND_DIR%"
call npm install
set "ERR=%ERRORLEVEL%"
if not "%ERR%"=="0" (
  popd
  echo ERROR: npm install failed.
  exit /b 1
)
if not "%FRONTEND_MODE%"=="dev" (
  if "%RUN_AUTHOR_FE%"=="0" (
    call npm run build:author
    if errorlevel 1 (
      popd
      echo ERROR: npm run build:author failed.
      exit /b 1
    )
  )
  if "%RUN_PUBLISH_FE%"=="0" (
    call npm run build:publish
    if errorlevel 1 (
      popd
      echo ERROR: npm run build:publish failed.
      exit /b 1
    )
  )
)
popd
exit /b 0

:StartFrontend
rem If both author/publish frontend are already running, skip start.
if "%RUN_AUTHOR_FE%"=="1" if "%RUN_PUBLISH_FE%"=="1" exit /b 0

set "FRONTEND_DIR=%CD%\frontend"
rem UTF-8 code page so Korean logs display correctly
rem dev: next dev. start: next start (:BuildFrontend 에서 build 수행)
if "%FRONTEND_MODE%"=="dev" (
  if "%RUN_AUTHOR_FE%"=="0" (
    rem 창 제목은 next.config / instrumentation.ts 가 process.title 로 고정( next 가 덮어쓰는 것 완화 )
    start "sunset-cms-frontend-author-3001" cmd /k chcp 65001 ^>nul ^& cd /d "%FRONTEND_DIR%" ^& npm run dev:author
  )
  if "%RUN_PUBLISH_FE%"=="0" (
    start "sunset-cms-frontend-publish-3000" cmd /k chcp 65001 ^>nul ^& cd /d "%FRONTEND_DIR%" ^& npm run dev:publish
  )
) else (
  if "%RUN_AUTHOR_FE%"=="0" (
    start "sunset-cms-frontend-author-3001" cmd /k chcp 65001 ^>nul ^& cd /d "%FRONTEND_DIR%" ^& npm run start -w apps/cms-author
  )
  if "%RUN_PUBLISH_FE%"=="0" (
    start "sunset-cms-frontend-publish-3000" cmd /k chcp 65001 ^>nul ^& cd /d "%FRONTEND_DIR%" ^& npm run start -w apps/cms-publish
  )
)
exit /b 0

:LoadListeningPorts
rem Avoid spawning PowerShell once per port check (slow on Windows).
rem Build a space-padded list like: " 5432 6379 8081 ..."
set "LISTENING_PORTS= "
for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty LocalPort | Sort-Object -Unique"`) do (
  set "LISTENING_PORTS=!LISTENING_PORTS!%%P "
)
exit /b 0

:IsPortListeningCached
set "PORT=%~1"
echo(!LISTENING_PORTS! | findstr /c:" %PORT% " >NUL
exit /b %ERRORLEVEL%

