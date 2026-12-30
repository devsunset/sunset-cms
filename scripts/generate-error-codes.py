#!/usr/bin/env python3
"""Generate docs/architecture/error-codes.md from ErrorCode.java.
Usage: generate-error-codes.py [--check]"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "backend/cms-common/src/main/java/com/sunset/cms/common/exception/ErrorCode.java"
OUT = ROOT / "docs/architecture/error-codes.md"
STATUS = {
    "BAD_REQUEST": 400, "UNAUTHORIZED": 401, "FORBIDDEN": 403,
    "NOT_FOUND": 404, "CONFLICT": 409, "PAYLOAD_TOO_LARGE": 413,
    "CONTENT_TOO_LARGE": 413, "UNPROCESSABLE_ENTITY": 422,
    "UNPROCESSABLE_CONTENT": 422, "TOO_MANY_REQUESTS": 429,
    "INTERNAL_SERVER_ERROR": 500, "SERVICE_UNAVAILABLE": 503,
}

def render() -> str:
    text = SRC.read_text()
    rows = []
    pattern = re.compile(
        r'^\s{4}([A-Z][A-Z0-9_]*)\(\s*HttpStatus\.([A-Z_]+),\s*"([^"]+)",\s*"([^"]*)"\)',
        re.M,
    )
    for name, status, code, message in pattern.findall(text):
        rows.append((code, name, STATUS.get(status, status), message))
    lines = [
        "# 오류 코드 목록",
        "",
        "`ErrorCode` 열거형에서 자동 생성한다. 직접 수정하지 말고",
        "`scripts/generate-error-codes.py`를 실행한다. 클라이언트는 HTTP 상태와",
        "오류 코드를 기준으로 분기하고 메시지 문자열에 의존하지 않는다.",
        "",
        "| 코드 | 이름 | HTTP | 메시지 |",
        "|---|---|---|---|",
    ]
    for code, name, status, message in rows:
        lines.append(f"| {code} | {name} | {status} | {message} |")
    return "\n".join(lines) + "\n"

if __name__ == "__main__":
    content = render()
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text() != content:
            print("error-codes.md is stale; run scripts/generate-error-codes.py", file=sys.stderr)
            sys.exit(1)
    else:
        OUT.write_text(content)
        print(f"wrote {OUT}")
