#!/usr/bin/env python3
"""SUNSET CMS 브랜드 자산 생성기.

로고·파비콘·기본 콘텐츠(seed) 이미지를 한 벌로 생성한다.
디자인 기준: 잉크(#18181B) + 흰색/징크 + 앰버 1색. 그라데이션·파스텔·
햇살/언덕 일러스트를 쓰지 않고, 실제 제품 화면(사이드바·표·차트)을
정렬된 도형으로 표현한다. 생성물은 세 복사본에 동일하게 쓴다.
  - frontend/apps/cms-author/public (+ seed/)
  - frontend/apps/cms-publish/public (+ seed/)
  - backend/cms-infra/src/main/resources/seed-assets (manifest 체크섬 갱신)
사용법: python3 scripts/generate-brand-assets.py
"""
import hashlib
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INK = "#18181B"
INK2 = "#27272A"
ZINC = "#52525B"
MUTE = "#71717A"
LINE = "#E4E4E7"
LINE_D = "#3F3F46"
BG = "#FAFAFA"
WHITE = "#FFFFFF"
AMBER = "#D97706"
AMBER_B = "#F59E0B"
FONT = "Pretendard, 'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
MONO = "'JetBrains Mono', 'SF Mono', Consolas, monospace"


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;")


def text(x, y, s, size, fill=INK, weight=600, anchor="start", spacing=0, font=FONT):
    return (f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" '
            f'font-weight="{weight}" letter-spacing="{spacing}" fill="{fill}" '
            f'text-anchor="{anchor}">{esc(s)}</text>')


def rect(x, y, w, h, fill=WHITE, rx=0, stroke=None, sw=1):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"{s}/>'


def line(x1, y1, x2, y2, stroke=LINE, sw=1):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{sw}"/>'


MARK_BG = "#171A1F"
MARK_CELL = "#F2EFE9"
MARK_CENTER = "#B08D57"
MARK_OUTLINE = "#5B626B"


def mark(x, y, size):
    """브랜드 마크: 콘텐츠 그리드.

    3x3 격자 셀 중 가운데 셀만 황동색으로 채우고 오른쪽 가운데
    셀은 외곽선만 남긴다. 콘텐츠 블록을 조립하는 제품의 성격을
    격자로 표현하며, 16px 파비콘에서도 형태가 뭉개지지 않는다.
    좌표는 64 기준 격자(icon.svg와 동일)를 size에 맞춰 축소한다.
    """
    u = size / 64
    def p(v):
        return round(v * u, 2)
    cells = []
    for row, cy in enumerate((11, 24.5, 38)):
        for col, cx in enumerate((11, 24.5, 38)):
            if row == 1 and col == 2:
                cells.append(
                    f'<rect x="{p(38.75)}" y="{p(25.25)}" width="{p(9.5)}" '
                    f'height="{p(9.5)}" rx="{p(1.8)}" fill="none" '
                    f'stroke="{MARK_OUTLINE}" stroke-width="{p(1.5)}"/>')
            else:
                fill = MARK_CENTER if row == 1 and col == 1 else MARK_CELL
                cells.append(rect(p(cx), p(cy), p(11), p(11), fill, rx=p(2.2)))
    return (
        f'<g transform="translate({x} {y})">'
        + rect(p(2), p(2), p(60), p(60), MARK_BG, rx=p(12))
        + "".join(cells)
        + "</g>"
    )


def dots(x, y, cols, rows, gap=28, fill=LINE_D):
    out = []
    for r in range(rows):
        for c in range(cols):
            out.append(f'<circle cx="{x + c * gap}" cy="{y + r * gap}" r="2" fill="{fill}"/>')
    return "".join(out)


def svg(w, h, title, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="0 0 {w} {h}" role="img" aria-label="{esc(title)}">'
            f'<title>{esc(title)}</title>{body}</svg>\n')


def window(x, y, w, h, title, dark=False):
    """제품 창 프레임: 타이틀 바 + 신호등 대신 정렬된 점 3개."""
    bg = INK if dark else WHITE
    bar = INK2 if dark else BG
    ln = LINE_D if dark else LINE
    tc = WHITE if dark else INK
    out = [rect(x, y, w, h, bg, rx=12, stroke=ln),
           rect(x, y, w, 44, bar, rx=12), rect(x, y + 32, w, 12, bar),
           line(x, y + 44, x + w, y + 44, ln)]
    for i in range(3):
        out.append(f'<circle cx="{x + 22 + i * 20}" cy="{y + 22}" r="5" '
                   f'fill="{AMBER_B if i == 0 else ("#52525B" if dark else "#D4D4D8")}"/>')
    out.append(text(x + 92, y + 28, title, 15, tc, 600, font=MONO))
    return "".join(out)


def sidebar(x, y, w, h, items, active=0):
    out = [rect(x, y, w, h, INK), mark(x + 18, y + 16, 30),
           text(x + 58, y + 37, "SUNSET", 16, WHITE, 700, spacing=2)]
    for i, name in enumerate(items):
        iy = y + 76 + i * 46
        if i == active:
            out.append(rect(x + 12, iy - 26, w - 24, 38, INK2, rx=8))
            out.append(rect(x + 12, iy - 26, 3, 38, AMBER_B, rx=1.5))
        out.append(text(x + 28, iy, name, 16, WHITE if i == active else "#A1A1AA", 600))
    return "".join(out)


def stat_cards(x, y, w, cards, gap=16):
    cw = (w - gap * (len(cards) - 1)) / len(cards)
    out = []
    for i, (label, value) in enumerate(cards):
        cx = x + i * (cw + gap)
        out.append(rect(cx, y, cw, 96, WHITE, rx=10, stroke=LINE))
        out.append(rect(cx, y, cw, 3, AMBER if i == 0 else INK, rx=1.5))
        out.append(text(cx + 18, y + 36, label, 15, MUTE, 600))
        out.append(text(cx + 18, y + 76, value, 34, INK, 800))
    return "".join(out)


def bar_chart(x, y, w, h, values):
    n = len(values)
    bw = w / n * 0.52
    step = w / n
    out = []
    for i in range(4):
        gy = y + h * i / 3
        out.append(line(x, gy, x + w, gy, LINE))
    pts = []
    for i, v in enumerate(values):
        bh = h * v
        bx = x + i * step + (step - bw) / 2
        out.append(rect(bx, y + h - bh, bw, bh, AMBER if i == n - 1 else INK, rx=4))
        pts.append(f"{bx + bw / 2},{y + h - bh - 14}")
    out.append(f'<polyline points="{" ".join(pts)}" fill="none" stroke="{AMBER}" '
               f'stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')
    return "".join(out)


def rows(x, y, w, data, rh=52):
    out = []
    for i, (a, b, badge) in enumerate(data):
        ry = y + i * rh
        out.append(line(x, ry + rh - 1, x + w, ry + rh - 1, LINE))
        out.append(f'<circle cx="{x + 10}" cy="{ry + rh / 2 - 4}" r="4" '
                   f'fill="{AMBER if i == 0 else "#D4D4D8"}"/>')
        out.append(text(x + 28, ry + rh / 2 + 2, a, 16, INK, 600))
        out.append(text(x + w - 150, ry + rh / 2 + 2, b, 14, MUTE, 500, font=MONO))
        bw = 26 + len(badge) * 15
        out.append(rect(x + w - bw, ry + rh / 2 - 16, bw, 26, INK if i == 0 else BG,
                        rx=13, stroke=None if i == 0 else LINE))
        out.append(text(x + w - bw / 2, ry + rh / 2 + 2, badge, 13,
                        WHITE if i == 0 else ZINC, 700, anchor="middle"))
    return "".join(out)


NAV = ["대시보드", "콘텐츠", "자산", "결재", "통계", "설정"]


def hero():
    body = rect(0, 0, 1600, 900, "#0B0B0D") + dots(96, 96, 10, 4)
    body += mark(112, 210, 64)
    body += text(112, 392, "SUNSET CMS", 92, WHITE, 800, spacing=-1)
    body += rect(116, 424, 64, 5, AMBER_B, rx=2.5)
    body += text(112, 492, "작성부터 발행·GEO까지", 44, AMBER_B, 800)
    body += text(112, 552, "템플릿 작성 · 결재 승인 · 공개 발행", 27, "#D4D4D8", 500)
    body += text(112, 592, "검색·AI 노출 최적화까지 한 화면에서", 27, "#D4D4D8", 500)
    body += text(112, 788, "CONTENT MANAGEMENT SYSTEM", 16, MUTE, 600, spacing=4, font=MONO)
    # 우측 제품 창
    body += window(880, 150, 608, 600, "sunset-cms / admin")
    body += sidebar(880, 194, 168, 556, NAV[:5], 0)
    body += stat_cards(1072, 222, 392, [("발행", "128"), ("결재 대기", "7")])
    body += rect(1072, 342, 392, 252, WHITE, rx=10, stroke=LINE)
    body += text(1092, 376, "주간 발행·조회 추이", 16, INK, 700)
    body += bar_chart(1096, 404, 344, 150, [0.35, 0.5, 0.42, 0.66, 0.58, 0.82, 0.95])
    body += rows(1072, 622, 392, [("홈 배너 교체", "오늘", "발행"), ("공지 템플릿", "어제", "검토")], rh=48)
    return svg(1600, 900, "SUNSET CMS 작성부터 발행·GEO까지", body)


def hero_mobile():
    body = rect(0, 0, 900, 1200, "#0B0B0D") + dots(72, 80, 8, 3)
    body += mark(84, 190, 72)
    body += text(84, 392, "SUNSET CMS", 84, WHITE, 800, spacing=-1)
    body += rect(88, 424, 64, 5, AMBER_B, rx=2.5)
    body += text(84, 494, "작성부터 발행·GEO까지", 42, AMBER_B, 800)
    body += text(84, 552, "템플릿 작성 · 결재 승인 · 공개 발행", 26, "#D4D4D8", 500)
    body += window(84, 640, 732, 440, "sunset-cms / admin")
    body += sidebar(84, 684, 196, 396, NAV[:5], 0)
    body += stat_cards(308, 712, 480, [("발행", "128"), ("GEO 점수", "94")])
    body += rect(308, 832, 480, 220, WHITE, rx=10, stroke=LINE)
    body += text(330, 866, "주간 발행·조회 추이", 16, INK, 700)
    body += bar_chart(334, 892, 428, 128, [0.35, 0.5, 0.42, 0.66, 0.58, 0.82, 0.95])
    return svg(900, 1200, "SUNSET CMS 작성부터 발행·GEO까지", body)


def og():
    body = rect(0, 0, 1200, 630, "#0B0B0D") + dots(80, 72, 8, 3)
    body += mark(88, 150, 56)
    body += text(88, 308, "SUNSET CMS", 76, WHITE, 800, spacing=-1)
    body += rect(92, 336, 56, 5, AMBER_B, rx=2.5)
    body += text(88, 398, "작성부터 발행·GEO까지", 36, AMBER_B, 800)
    body += text(88, 448, "콘텐츠 관리의 새로운 기준", 24, "#D4D4D8", 500)
    body += window(760, 120, 352, 390, "admin")
    body += sidebar(760, 164, 140, 346, NAV[:4], 0)
    body += stat_cards(924, 188, 164, [("발행", "128")])
    body += rect(924, 304, 164, 182, WHITE, rx=10, stroke=LINE)
    body += bar_chart(942, 340, 128, 112, [0.4, 0.62, 0.52, 0.88])
    return svg(1200, 630, "SUNSET CMS 작성부터 발행·GEO까지", body)


def banner():
    body = rect(0, 0, 1600, 480, "#0B0B0D") + dots(80, 64, 8, 2)
    body += mark(96, 92, 48)
    body += text(96, 232, "SUNSET CMS에 오신 것을 환영합니다", 52, WHITE, 800, spacing=-0.5)
    body += rect(100, 260, 56, 5, AMBER_B, rx=2.5)
    body += text(96, 322, "처음 시작하기 가이드에서 로그인부터 첫 발행까지 확인하세요", 26, "#D4D4D8", 500)
    body += window(1180, 84, 324, 312, "admin")
    body += rows(1206, 156, 272, [("콘텐츠 작성", "", "1"), ("결재 승인", "", "2"),
                                  ("공개 발행", "", "3"), ("GEO 점검", "", "4")], rh=56)
    return svg(1600, 480, "SUNSET CMS 환영 배너", body)


def dashboard():
    body = rect(0, 0, 1600, 1000, BG)
    body += window(96, 80, 1408, 840, "sunset-cms / admin / dashboard")
    body += sidebar(96, 124, 248, 796, NAV, 0)
    body += text(392, 186, "대시보드", 34, INK, 800)
    body += text(392, 222, "운영 핵심 지표를 한눈에 확인합니다", 17, MUTE, 500)
    body += stat_cards(392, 252, 1064, [("발행 콘텐츠", "128"), ("결재 대기", "7"),
                                        ("GEO 점수", "94"), ("오늘 조회", "3,240")])
    body += rect(392, 380, 1064, 492, WHITE, rx=10, stroke=LINE)
    body += text(424, 428, "주간 발행·조회 추이", 19, INK, 700)
    body += text(1424, 428, "최근 7일", 15, MUTE, 500, anchor="end", font=MONO)
    body += bar_chart(448, 478, 952, 330, [0.32, 0.48, 0.4, 0.62, 0.55, 0.8, 0.95])
    return svg(1600, 1000, "SUNSET CMS 관리자 대시보드 일러스트", body)


BLOCKS = [("제목", "H"), ("본문", "¶"), ("이미지", "▦"), ("갤러리", "▤"),
          ("동영상", "▶"), ("표", "▥"), ("목록", "☰"), ("카드", "▢"),
          ("배너", "▬"), ("버튼", "→"), ("인용", "❝"), ("CTA", "➜")]


def blocks():
    body = rect(0, 0, 1600, 1000, BG)
    body += window(96, 80, 1408, 840, "sunset-cms / editor / blocks")
    body += sidebar(96, 124, 248, 796, NAV, 1)
    body += text(392, 186, "블록 컴포넌트", 34, INK, 800)
    body += text(392, 222, "조립하듯 쌓는 본문 구성 — 블록 21종", 17, MUTE, 500)
    for i, (name, glyph) in enumerate(BLOCKS):
        cx = 392 + (i % 4) * 272
        cy = 256 + (i // 4) * 200
        body += rect(cx, cy, 248, 176, WHITE, rx=10, stroke=AMBER if i == 0 else LINE,
                     sw=2 if i == 0 else 1)
        body += rect(cx + 20, cy + 20, 44, 44, INK if i == 0 else BG, rx=10,
                     stroke=None if i == 0 else LINE)
        body += text(cx + 42, cy + 50, glyph, 22, AMBER_B if i == 0 else ZINC, 700, anchor="middle")
        body += text(cx + 20, cy + 108, name, 21, INK, 700)
        body += rect(cx + 20, cy + 128, 150, 8, LINE, rx=4)
        body += rect(cx + 20, cy + 146, 96, 8, LINE, rx=4)
    return svg(1600, 1000, "SUNSET CMS 블록 컴포넌트 팔레트 일러스트", body)


def workflow():
    steps = [("작성", "템플릿으로 본문 구성"), ("검수·결재", "단계별 검토와 승인"),
             ("발행", "공개 사이트에 반영"), ("GEO·통계", "검색·AI 인용 점검")]
    body = rect(0, 0, 1600, 900, BG)
    body += mark(112, 96, 44)
    body += text(112, 216, "콘텐츠가 독자에게 닿기까지", 48, INK, 800, spacing=-0.5)
    body += rect(116, 244, 56, 5, AMBER, rx=2.5)
    for i, (name, desc) in enumerate(steps):
        cx = 112 + i * 356
        last = i == len(steps) - 1
        body += rect(cx, 360, 312, 300, INK if last else WHITE, rx=12,
                     stroke=None if last else LINE)
        body += f'<circle cx="{cx + 52}" cy="432" r="26" fill="{AMBER if last else INK}"/>'
        body += text(cx + 52, 443, str(i + 1), 24, WHITE, 800, anchor="middle")
        body += text(cx + 36, 528, name, 32, WHITE if last else INK, 800)
        body += text(cx + 36, 572, desc, 19, "#D4D4D8" if last else MUTE, 500)
        body += rect(cx + 36, 606, 120, 8, LINE_D if last else LINE, rx=4)
        if not last:
            body += text(cx + 312 + 22, 522, "→", 30, AMBER, 800, anchor="middle")
    body += text(112, 780, "작성부터 발행까지, 권한과 이력이 모든 단계에 남습니다", 22, ZINC, 500)
    return svg(1600, 900, "SUNSET CMS 콘텐츠 운영 흐름도", body)


def icon_paths(kind, cx, cy, s=1.0, stroke=INK):
    """24 그리드 라인 아이콘(스트로크 2, 라운드 캡)을 cx,cy 중심에 그린다."""
    def t(x, y):
        return f"{cx + (x - 12) * s:.1f} {cy + (y - 12) * s:.1f}"
    def L(*pts):
        return "M" + "L".join(t(x, y) for x, y in pts)
    P = {
        "editor": [L((4, 6), (20, 6)), L((4, 12), (20, 12)), L((4, 18), (14, 18))],
        "approval": [L((4, 12.5), (9, 17.5), (20, 6.5))],
        "assets": [L((3, 5), (21, 5), (21, 19), (3, 19), (3, 5)),
                   L((3, 16), (8, 11), (12, 15), (15, 12), (21, 18))],
        "geo": [f"M{t(4, 11)}a{7 * s} {7 * s} 0 1 0 {14 * s} 0a{7 * s} {7 * s} 0 1 0 {-14 * s} 0",
                L((16.5, 16.5), (21, 21))],
        "permissions": [L((12, 3), (19, 6), (19, 11)) +
                        f"C{t(19, 16)} {t(15.5, 19)} {t(12, 21)}C{t(8.5, 19)} {t(5, 16)} {t(5, 11)}" +
                        L((5, 6), (12, 3)),
                        L((9, 12), (11, 14), (15, 10))],
        "publish": [f"M{t(3, 12)}a{9 * s} {9 * s} 0 1 0 {18 * s} 0a{9 * s} {9 * s} 0 1 0 {-18 * s} 0",
                    L((3, 12), (21, 12)),
                    f"M{t(12, 3)}c{3 * s} {3 * s} {3 * s} {15 * s} 0 {18 * s}"
                    f"c{-3 * s} {-3 * s} {-3 * s} {-15 * s} 0 {-18 * s}"],
    }[kind]
    out = "".join(f'<path d="{d}" fill="none" stroke="{stroke}" stroke-width="{2 * s}" '
                  f'stroke-linecap="round" stroke-linejoin="round"/>' for d in P)
    if kind == "assets":
        out += f'<circle cx="{cx - 4 * s}" cy="{cy - 3 * s}" r="{1.8 * s}" fill="{AMBER}"/>'
    if kind == "approval":
        out = out.replace(f'stroke="{stroke}"', f'stroke="{AMBER}"')
    return out


GALLERY = {
    "gallery-editor": ("editor", "블록 편집", "조립하듯 쌓는 본문 구성"),
    "gallery-approval": ("approval", "결재 승인", "단계별 검토 후 안전하게 발행"),
    "gallery-assets": ("assets", "자산 관리", "이미지와 파일을 분류해 재사용"),
    "gallery-geo": ("geo", "SEO·GEO", "검색과 AI 인용에 맞춘 메타 등록"),
    "gallery-permissions": ("permissions", "권한 관리", "역할별 메뉴 권한을 분리"),
    "gallery-publish": ("publish", "공개 발행", "승인된 콘텐츠를 공개 사이트로"),
}


def gallery(name):
    kind, title, desc = GALLERY[name]
    body = rect(0, 0, 800, 600, BG)
    body += rect(0, 0, 800, 600, "none", stroke=LINE)
    body += mark(56, 48, 36)
    body += text(106, 74, "SUNSET CMS", 17, INK, 700, spacing=2)
    body += text(744, 74, kind.upper(), 14, MUTE, 600, anchor="end", spacing=2, font=MONO)
    body += line(56, 116, 744, 116, LINE)
    # 중앙 패널: 아이콘 타일 + 스켈레톤 행
    body += rect(56, 152, 688, 264, WHITE, rx=12, stroke=LINE)
    body += rect(96, 196, 120, 120, INK, rx=16)
    body += icon_paths(kind, 156, 256, s=3.4, stroke=WHITE)
    for i, w in enumerate([360, 300, 408]):
        body += rect(256, 212 + i * 44, w, 14, LINE if i else "#D4D4D8", rx=7)
    body += rect(256, 348, 132, 36, AMBER, rx=8)
    body += text(322, 372, "기능 보기", 16, WHITE, 700, anchor="middle")
    body += text(56, 492, title, 40, INK, 800)
    body += rect(60, 514, 44, 4, AMBER, rx=2)
    body += text(56, 558, desc, 21, ZINC, 500)
    return svg(800, 600, f"SUNSET CMS {title}", body)


def avatar(letter, title):
    body = rect(0, 0, 240, 240, MARK_BG)
    body += text(48, 116, letter, 72, WHITE, 800)
    # 오른쪽 아래에 콘텐츠 그리드 마크를 작게 얹는다.
    body += mark(140, 140, 64)
    return svg(240, 240, title, body)


def logo_svg():
    # 로고는 배경 타일 없이 격자 셀만 둔다(어두운 헤더 위에 직접 얹는 형태).
    cells = []
    for row, cy in enumerate((6.08, 15.2, 24.32)):
        for col, cx in enumerate((6.08, 15.2, 24.32)):
            if row == 1 and col == 2:
                cells.append(
                    f'<rect x="24.91" y="15.79" width="6.41" height="6.41" '
                    f'rx="1.19" fill="none" stroke="{MARK_OUTLINE}" '
                    f'stroke-width="1.19"/>')
            else:
                fill = MARK_CENTER if row == 1 and col == 1 else MARK_CELL
                cells.append(rect(cx, cy, 7.6, 7.6, fill, rx=1.52))
    body = '<g transform="translate(1 1)">' + "".join(cells) + "</g>"
    body += text(50, 27, "SUNSET", 17, WHITE, 700, spacing=2.5)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="168" height="40" '
            f'viewBox="0 0 168 40" fill="none">{body}</svg>\n')


def icon_svg():
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" '
            f'viewBox="0 0 64 64">{mark(0, 0, 64)}</svg>\n')


def mark_png(size):
    """마크를 PNG로 그린다(파비콘·애플 터치 아이콘 공용)."""
    from PIL import Image, ImageDraw
    scale = 8
    img = Image.new("RGBA", (size * scale, size * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    u = size * scale / 64
    d.rounded_rectangle([2 * u, 2 * u, 62 * u, 62 * u], radius=12 * u, fill=(23, 26, 31, 255))
    for row, cy in enumerate((11, 24.5, 38)):
        for col, cx in enumerate((11, 24.5, 38)):
            if row == 1 and col == 2:
                d.rounded_rectangle(
                    [38.75 * u, 25.25 * u, 48.25 * u, 34.75 * u],
                    radius=1.8 * u, outline=(91, 98, 107, 255), width=max(1, round(1.5 * u)))
            else:
                fill = (176, 141, 87, 255) if row == 1 and col == 1 else (242, 239, 233, 255)
                d.rounded_rectangle(
                    [cx * u, cy * u, (cx + 11) * u, (cy + 11) * u],
                    radius=2.2 * u, fill=fill)
    return img.resize((size, size), Image.LANCZOS)


def apple_touch_icon():
    import io
    buf = io.BytesIO()
    mark_png(180).save(buf, "PNG")
    return buf.getvalue()


def favicon_ico():
    """마크를 16/32/48 PNG로 그린 ICO(PNG 내장)."""
    entries = []
    for size in (16, 32, 48):
        img = mark_png(size)
        import io
        buf = io.BytesIO()
        img.save(buf, "PNG")
        entries.append((size, buf.getvalue()))
    header = struct.pack("<HHH", 0, 1, len(entries))
    offset = 6 + 16 * len(entries)
    directory, payload = b"", b""
    for size, png in entries:
        directory += struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, len(png), offset)
        payload += png
        offset += len(png)
    return header + directory + payload


SEED = {
    "hero-sunset.svg": hero,
    "hero-sunset-mobile.svg": hero_mobile,
    "og-sunset.svg": og,
    "banner-home.svg": banner,
    "dashboard.svg": dashboard,
    "blocks.svg": blocks,
    "workflow.svg": workflow,
    **{f"{k}.svg": (lambda k=k: gallery(k)) for k in GALLERY},
}
AUTHOR_FRONT = {
    "author-editor.svg": lambda: avatar("편", "작성자 프로필 이미지"),
    "author-guide.svg": lambda: avatar("가", "작성자 프로필 이미지"),
    "author-ops.svg": lambda: avatar("운", "작성자 프로필 이미지"),
}
ALT = {
    "hero-sunset.svg": "잉크 배경에 SUNSET CMS 관리자 화면을 표현한 대표 이미지",
    "hero-sunset-mobile.svg": "모바일 화면 비율에 맞춘 SUNSET CMS 대표 이미지",
}


def write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(content, bytes):
        path.write_bytes(content)
    else:
        path.write_text(content, encoding="utf-8")
    print("write", path.relative_to(ROOT))


def main():
    author_pub = ROOT / "frontend/apps/cms-author/public"
    publish_pub = ROOT / "frontend/apps/cms-publish/public"
    backend_seed = ROOT / "backend/cms-infra/src/main/resources/seed-assets"
    for pub in (author_pub, publish_pub):
        write(pub / "sunset-logo.svg", logo_svg())
        write(pub / "icon.svg", icon_svg())
        write(pub / "favicon.ico", favicon_ico())
        write(pub / "apple-touch-icon.png", apple_touch_icon())
        for name, fn in {**SEED, **AUTHOR_FRONT}.items():
            write(pub / "seed" / name, fn())
    for name, fn in SEED.items():
        write(backend_seed / name, fn())
    write(backend_seed / "author-sunset.svg", avatar("S", "sunset 작성자 프로필 이미지"))
    # manifest 체크섬·크기·대체텍스트 갱신
    manifest_path = backend_seed / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    for asset in manifest["assets"]:
        target = backend_seed / asset["resourcePath"]
        data = target.read_bytes()
        asset["fileSize"] = len(data)
        asset["checksumSha256"] = hashlib.sha256(data).hexdigest()
        if asset["resourcePath"] in ALT:
            asset["altText"] = ALT[asset["resourcePath"]]
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
                             encoding="utf-8")
    print("write", manifest_path.relative_to(ROOT))


if __name__ == "__main__":
    main()
