"""README 다이어그램 SVG 생성기. 실행하면 docs/images/diagram-*.svg 를 다시 만든다."""
import os
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'docs', 'images')
os.makedirs(OUT, exist_ok=True)
FONT = "'Pretendard','Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif"
INK='#111318'; LINE='#94a3b8'; SLATE='#475569'

def svg(w,h,body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" font-family="{FONT}">'
      f'<rect x="1" y="1" width="{w-2}" height="{h-2}" rx="16" fill="#fbfcfe" stroke="#d7dee8" stroke-width="1.5"/>'
      f'<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
      f'<path d="M0,0 L10,5 L0,10 z" fill="{LINE}"/></marker></defs>{body}</svg>')

def box(x,y,w,h,fill,stroke,lines,rx=12,sw=1.5,dash='',tc=INK,fs=15,bold_first=True):
    s=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{dash}/>'
    n=len(lines); lh=fs+5; y0=y+h/2-(n-1)*lh/2+fs*0.36
    for i,t in enumerate(lines):
        b=' font-weight="700"' if (bold_first and i==0) else ''
        s+=f'<text x="{x+w/2}" y="{y0+i*lh}" text-anchor="middle" font-size="{fs}" fill="{tc}"{b}>{t}</text>'
    return s

def arrow(x1,y1,x2,y2,dash=''):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{LINE}" stroke-width="1.8" marker-end="url(#arr)"{dash}/>'

def path(d,dash=''):
    return f'<path d="{d}" fill="none" stroke="{LINE}" stroke-width="1.8" marker-end="url(#arr)"{dash}/>'

# 1 lifecycle
b=''; labels=['작성','검토','승인','발행','만료']; w=132; gap=36; x0=21; y=40
for i,t in enumerate(labels):
    x=x0+i*(w+gap)
    fill,stroke=('#fbbf24','#d97706') if t=='발행' else ('#f8fafc','#cbd5e1')
    b+=box(x,y,w,50,fill,stroke,[t],rx=25,fs=17)
    if i<4: b+=arrow(x+w+4,y+25,x+w+gap-4,y+25)
for i,t in [(3,'리비전'),(4,'휴지통 · 30일')]:
    x=x0+i*(w+gap)
    b+=arrow(x+w/2,y+54,x+w/2,124,' stroke-dasharray="5 4"')
    b+=box(x,128,w,44,'#fffbeb','#f59e0b',[t],rx=22,fs=15,tc='#92400e',dash=' stroke-dasharray="5 4"')
open(f'{OUT}/diagram-lifecycle.svg','w').write(svg(846,196,b))

# 2 performance
b=''
items=[(20,104,['방문자'],'#475569','#94a3b8','#ffffff',25),
       (158,152,['nginx','공유 캐시 · 압축'],'#fffbeb','#f59e0b',INK,12),
       (344,164,['cms-publish','Next.js SSR · ISR'],'#eff6ff','#60a5fa',INK,12),
       (542,128,['공개 API','읽기 전용'],'#eff6ff','#60a5fa',INK,12)]
for x,w,lines,fill,stroke,tc,rx in items:
    b+=box(x,72,w,64,fill,stroke,lines,rx=rx,fs=15,tc=tc)
for i in range(3):
    x,w=items[i][0],items[i][1]; nx=items[i+1][0]
    b+=arrow(x+w+4,104,nx-4,104)
for j,(lines,yy) in enumerate([(['Redis','cache-aside'],40),(['PostgreSQL'],128)]):
    b+=box(704,yy,122,52,'#f0fdf4','#4ade80',lines,rx=26,fs=13)
    b+=path(f'M670 104 L688 104 L688 {yy+26} L700 {yy+26}')
open(f'{OUT}/diagram-performance.svg','w').write(svg(846,208,b))

# 3 architecture
b=''
def group(x,y,w,h,label):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="#94a3b8" fill-opacity="0.08" stroke="#b6c2d2" stroke-width="1.2"/>'
            f'<text x="{x+w/2}" y="{y+22}" text-anchor="middle" font-size="13" fill="#71809a" font-weight="700">{label}</text>')
b+=box(343,22,160,46,'#475569','#94a3b8',['브라우저'],rx=23,fs=16,tc='#ffffff')
b+=group(173,100,500,104,'진입')
b+=box(203,132,200,58,'#fffbeb','#f59e0b',['nginx :3000','캐시 · 압축 · TLS'],fs=14)
b+=box(443,132,200,58,'#fffbeb','#f59e0b',['cms-author :3001','관리자 포털'],fs=14)
b+=group(83,240,680,196,'애플리케이션')
b+=box(123,276,290,62,'#eff6ff','#60a5fa',['cms-publish','공개 사이트 · SSR'],fs=14)
b+=box(433,276,290,62,'#eff6ff','#60a5fa',['cms-api-author :8081','관리자 API'],fs=14)
b+=box(123,356,290,62,'#eff6ff','#60a5fa',['cms-api-publish :8082','공개 API · 읽기 전용'],fs=14)
b+=box(433,356,290,62,'#eff6ff','#60a5fa',['cms-worker','배포 · 집계 · 메일 · GEO · SEO'],fs=14)
b+=box(298,464,250,58,'#475569','#f59e0b',['cms-infra','Security · MyBatis · 감사'],fs=14,tc='#fbbf24',sw=2)
b+=group(83,548,680,100,'데이터')
data=['PostgreSQL','Redis','Elasticsearch','Silo / S3 자산']
for i,t in enumerate(data):
    b+=box(103+i*168,584,152,50,'#f0fdf4','#4ade80',[t],rx=25,fs=13.5)
b+=path('M403 68 L403 84 L303 84 L303 128')
b+=path('M443 68 L443 84 L543 84 L543 128')
b+=path('M303 190 L303 222 L268 222 L268 272')
b+=path('M543 190 L543 222 L578 222 L578 272')
b+=arrow(268,338,268,352)
b+=path('M578 338 L578 460 L500 460 L500 464')
b+=arrow(268,418,340,460)
b+=arrow(578,418,506,460)
for i in range(4):
    cx=103+i*168+76
    b+=path(f'M423 522 L423 536 L{cx} 536 L{cx} 580')
open(f'{OUT}/diagram-architecture.svg','w').write(svg(846,668,b))

# 4 sequence
b=''
parts=[(100,'방문자'),(278,'nginx'),(456,'cms-publish'),(634,'공개 API'),(782,'Redis')]
for cx,t in parts:
    w=128 if cx<700 else 108
    fill,stroke,tc=('#475569','#94a3b8','#ffffff') if t=='방문자' else ('#eff6ff','#60a5fa',INK)
    b+=box(cx-w/2,24,w,46,fill,stroke,[t],fs=15,tc=tc)
    b+=f'<line x1="{cx}" y1="70" x2="{cx}" y2="500" stroke="{LINE}" stroke-width="1.4" stroke-dasharray="4 4"/>'
b+=f'<rect x="30" y="138" width="786" height="318" rx="10" fill="#fffbeb" fill-opacity="0.55" stroke="#f59e0b" stroke-width="1.4" stroke-dasharray="6 4"/>'
b+=f'<rect x="30" y="138" width="52" height="26" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="56" y="156" text-anchor="middle" font-size="13" font-weight="700" fill="#92400e">alt</text>'
b+=f'<text x="423" y="156" text-anchor="middle" font-size="13" font-weight="700" fill="#d97706">[캐시 적중]</text>'
b+=f'<line x1="30" y1="214" x2="816" y2="214" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="6 4"/>'
b+=f'<text x="423" y="208" text-anchor="middle" font-size="13" font-weight="700" fill="#d97706">[캐시 없음]</text>'
msgs=[(1,100,278,112,'페이지 요청',0),(2,278,100,188,'캐시 응답',1),
      (3,278,456,248,'프록시',0),(4,456,634,288,'콘텐츠 조회',0),
      (5,634,782,328,'cache-aside 조회',0),(6,634,456,368,'콘텐츠',1),
      (7,456,278,408,'SSR 렌더링',1),(8,278,100,442,'응답 + 캐시 저장',1),
      (9,100,782,492,'조회수 이벤트 (비동기)',1)]
for n,x1,x2,y,t,dashed in msgs:
    dash=' stroke-dasharray="6 4"' if dashed else ''
    b+=arrow(x1,y,x2-(6 if x2>x1 else -6),y,dash)
    b+=f'<circle cx="{x1}" cy="{y}" r="11" fill="#94a3b8"/><text x="{x1}" y="{y+4.5}" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">{n}</text>'
    b+=f'<text x="{(x1+x2)/2}" y="{y-9}" text-anchor="middle" font-size="13.5" fill="#475569">{t}</text>'
open(f'{OUT}/diagram-sequence.svg','w').write(svg(846,524,b))
print('done', os.listdir(OUT))
