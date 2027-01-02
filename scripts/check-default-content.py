#!/usr/bin/env python3
"""기본 콘텐츠 정합성 검사.

관리자 메뉴 매뉴얼(docs/manual/admin-menus.md) 44종과 V37 마이그레이션의
가이드가 1:1로 맞는지, 각 가이드 본문이 최소 블록 수·글자 수를 넘는지,
가이드 이미지가 매뉴얼 캡쳐와 같은 파일로 시드 자산에 등록됐는지,
자료실·금지 표기·버린 기능이 기본 콘텐츠에 남지 않았는지 검사한다.

사용법: python3 scripts/check-default-content.py
"""
import hashlib
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MIN_BLOCKS = 11
MIN_BLOCK_CHARS = 2500
FORBIDDEN = ["자료실", "Docker", "메가메뉴", "특장점", "localhost",
             "KB생각", "라이브카피", "공동편집", "품질점수", "경험조각", "콘텐츠조각"]


def main() -> int:
    errors = []
    manual = (ROOT / "docs/manual/admin-menus.md").read_text(encoding="utf-8")
    sections = re.split(r"\n## (?=\d+\. )", manual)[1:]
    menus = []
    for sec in sections:
        title_line = sec.split("\n")[0]
        name = title_line.split(". ", 1)[1].strip()
        slug = re.search(r"- 공개 가이드: `[^`]+/([^`]+)`", sec).group(1)
        img = re.search(r"!\[.*?\]\((images/[^)]+)\)", sec).group(1)
        for heading in ("### 화면 구성", "### 작업 절차", "### 주의 사항", "### 자주 묻는 질문"):
            if heading not in sec:
                errors.append(f"{name}: 매뉴얼에 {heading} 없음")
        menus.append((name, slug, img))
    if len(menus) != 44:
        errors.append(f"관리자 메뉴 매뉴얼이 44종이 아님: {len(menus)}종")

    v37_path = (ROOT / "backend/cms-infra/src/main/resources/db/migration"
                / "V37__default_content_rework.sql")
    v37 = v37_path.read_text(encoding="utf-8")

    # 가이드 메타데이터 JSON 추출
    guides = {}
    for match in re.finditer(r"\$v37json\$(\{.*?\})\$v37json\$::jsonb", v37, re.S):
        try:
            meta = json.loads(match.group(1))
        except json.JSONDecodeError:
            continue
        slug = meta.get("page", {}).get("meta", {}).get("slug", "")
        if slug.startswith("admin-guide-"):
            guides[slug] = meta

    manifest = json.loads((ROOT / "backend/cms-infra/src/main/resources/seed-assets"
                           / "manifest.json").read_text(encoding="utf-8"))
    assets = {a["resourcePath"]: a for a in manifest["assets"]}

    for name, slug, img in menus:
        meta = guides.get(slug)
        if meta is None:
            errors.append(f"{name}: V37에 가이드 {slug} 없음")
            continue
        if meta["page"]["seo"]["title"] != f"관리자 메뉴 가이드 — {name}":
            errors.append(f"{name}: 가이드 제목 불일치 {meta['page']['seo']['title']}")
        blocks = meta["blocks"]
        if len(blocks) < MIN_BLOCKS:
            errors.append(f"{name}: 블록 {len(blocks)}개 < {MIN_BLOCKS}개")
        chars = len(json.dumps(blocks, ensure_ascii=False))
        if chars < MIN_BLOCK_CHARS:
            errors.append(f"{name}: 본문 {chars}자 < {MIN_BLOCK_CHARS}자")
        types = [b["type"] for b in blocks]
        for required in ("IMAGE", "TABLE", "LIST", "ACCORDION"):
            if required not in types:
                errors.append(f"{name}: {required} 블록 없음")
        fname = pathlib.Path(img).name
        image_block = next(b for b in blocks if b["type"] == "IMAGE")
        if image_block["data"]["webPublishResource"] != fname:
            errors.append(f"{name}: 가이드 이미지가 매뉴얼 캡쳐({fname})와 다름")
        asset = assets.get(f"manual/{fname}")
        if asset is None:
            errors.append(f"{name}: 시드 자산 manual/{fname} 없음")
            continue
        seed_file = (ROOT / "backend/cms-infra/src/main/resources/seed-assets"
                     / "manual" / fname)
        manual_file = ROOT / "docs/manual" / img
        if not seed_file.exists() or seed_file.read_bytes() != manual_file.read_bytes():
            errors.append(f"{name}: 시드 캡쳐가 매뉴얼 캡쳐와 바이트 단위로 다름")
        if asset["storageUuid"] != image_block["data"]["webStorageUuid"]:
            errors.append(f"{name}: 자산 storageUuid와 가이드 이미지 참조 불일치")
        if asset["checksumSha256"] != hashlib.sha256(seed_file.read_bytes()).hexdigest():
            errors.append(f"{name}: 자산 체크섬 불일치")
        og = meta["page"]["seo"]["ogImage"]
        if not og.endswith("/" + fname):
            errors.append(f"{name}: 대표 이미지가 화면 캡쳐가 아님 {og}")

    # 신규 페이지와 자료실 제거 구문
    for slug in ("architecture", "implementation-technology", "product-features"):
        if f"'{slug}'" not in v37:
            errors.append(f"신규 페이지 {slug} 없음")
    if "DELETE FROM cms_site_node WHERE path = 'menu5'" not in v37:
        errors.append("자료실 노드 삭제 구문 없음")

    # 금지 표기: 삭제·교체 구문 안의 언급은 제외하고 본문 데이터만 검사한다.
    body_only = re.sub(r"--[^\n]*", "", v37)
    body_only = re.sub(r"DELETE FROM[^\n]*\n(?:[^\n]*\n)*?;", "", body_only)
    for term in FORBIDDEN:
        # 교체(replace) 구문의 옛 표기는 허용한다.
        hits = [line for line in body_only.splitlines()
                if term in line and "replace(" not in line and "LIKE" not in line
                and "keyword IN" not in line and "slug IN" not in line]
        if hits:
            errors.append(f"금지 표기 '{term}' 잔존: {hits[0][:100]}")

    if errors:
        print("기본 콘텐츠 검사 실패:")
        for error in errors:
            print(f"- {error}")
        return 1
    print(f"기본 콘텐츠 검사 통과: 관리자 메뉴 가이드 {len(menus)}종 1:1 대조, "
          f"블록 {MIN_BLOCKS}개·본문 {MIN_BLOCK_CHARS}자 이상, 캡쳐 자산 일치, 금지 표기 0건")
    return 0


if __name__ == "__main__":
    sys.exit(main())
