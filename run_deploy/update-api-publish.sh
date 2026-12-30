#!/usr/bin/env bash
# SUNSET CMS 백엔드 publish(api-publish) 모듈만 이미지 재빌드·컨테이너 교체 (Linux)
#
# 사용법: ./run_deploy/update-api-publish.sh [--pull] [--dry-run]
# 통합 스크립트 run_deploy/update-module.sh 에 위임한다.
# 구동 중인 다른 모듈, 데이터(볼륨), 비밀값은 그대로 유지된다.
set -uo pipefail
cd "$(dirname "$0")" || exit 1
exec ./update-module.sh api-publish "$@"
