# 공통 디자인 가이드 v2.0의 원본. Vercel 가이드(source-vercel.md)의 값을 읽어 tokens.json, common.css, TasselTheme.swift 를 만들고 대비를 확인한다.
# 실행: python3 build-tokens.py [common.css 를 복사할 폴더 ...]
import json, pathlib, re, shutil, sys
here = pathlib.Path(__file__).parent; src = (here/'source-vercel.md').read_text()
G = dict(re.findall(r'^  ([\w-]+): "(#[0-9a-f]{6})"', src.split('\ntypography:')[0], re.M)); assert len(G) == 30, len(G)
def g(k, dark, use): return (G[k], dark or G[k], use, k)
def add(l, d, use): return (l, d, use, '더함')
# 이름: (라이트, 다크, 쓰임, 출처). 다크 값은 가이드에 없어 모두 새로 정했다
T = {
 't': g('primary', '#ededed', '주요 버튼, 고른 필터, 아이콘 바탕'), 'on-t': g('on-primary', '#0a0a0a', '주요 버튼 위 글자'),
 'ink': g('ink', '#ededed', '제목, 중요한 글'), 'body': g('body', '#a8a8a8', '설명, 날짜, 메뉴'),
 'canvas': g('canvas', '#000000', '화면 바탕'), 'surface': g('canvas-elevated', '#0f0f0f', '카드, 입력, 보조 버튼'),
 'iv': g('hairline-soft', '#1f1f1f', '타일, 고른 메뉴, 막대 바탕'), 'line': g('hairline', '#2e2e2e', '카드·표·버튼의 1px 선'),
 'link': g('link-deep', '#6bb0ff', '링크, 포커스, 완료'), 'link-soft': g('link-soft', '#10294d', '제안 칩, 내 말풍선'),
 'error': g('error-deep', '#ff8080', '오류·위험 글자'), 'error-fill': g('error', '#ff4d4d', '넘은 막대, 오류 테두리'), 'error-soft': add('#ffe5e5', '#3b1214', '위험 칩 면'),
 'warn': add('#8a4500', '#ffc966', '주의 글자. 가이드의 #ab570a은 주의 면 위에서 4.6으로 빠듯해 조금 어둡게'), 'warn-soft': g('warning-soft', '#3a2705', '주의 칩 면'),
 'bar': g('primary', '#ededed', '업무량·진행·제안안 막대'),
 'team-1': g('link-soft', None, '간트 팀 막대'), 'team-2': g('violet-soft', None, '간트 팀 막대'), 'team-3': g('cyan-soft', None, '간트 팀 막대'), 'team-4': g('warning-soft', None, '간트 팀 막대'), 'on-team': g('ink', None, '팀 막대 위 글자'),
 'bd': add('#8a8a8a', '#707070', '입력 테두리. 가이드의 #ebebeb는 대비 1.19라 입력 칸을 알아보기 어려움'), 'placeholder': add('#6f6f6f', '#8f8f8f', '입력 안내 글자. 가이드의 #a1a1a1은 대비 2.58'),
 'off-bg': g('hairline', '#1f1f1f', '비활성 버튼 면'), 'off-text': add('#5c5c5c', '#a1a1a1', '비활성 버튼 글자'),
}
def lum(h):
    v = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]; v = [x/12.92 if x <= .03928 else ((x+.055)/1.055)**2.4 for x in v]; return .2126*v[0]+.7152*v[1]+.0722*v[2]
def cr(a, b): x, y = sorted((lum(a), lum(b)), reverse=True); return round((x+.05)/(y+.05), 2)
P = [('on-t','t',4.5)] + [(a, b, 4.5) for a in ('ink','body') for b in ('canvas','surface','iv')] + [('link','canvas',4.5),('link','surface',4.5),('link','link-soft',4.5),('ink','link-soft',4.5),('error','surface',4.5),('error','error-soft',4.5),('warn','warn-soft',4.5),('placeholder','surface',4.5),('off-text','off-bg',4.5)] + [('on-team', f'team-{i}', 4.5) for i in (1,2,3,4)] + [('bd','surface',3),('bar','iv',3),('error-fill','surface',3),('error-fill','iv',3)]
C = [{'fg': a, 'bg': b, 'need': n, 'light': cr(T[a][0], T[b][0]), 'dark': cr(T[a][1], T[b][1])} for a, b, n in P]
bad = [c for c in C if min(c['light'], c['dark']) < c['need']]; assert not bad, bad
TYPE = {k: {'size': int(s), 'weight': int(w), 'line': int(l), 'track': float(t)} for k, s, w, l, t in re.findall(r'  ([\w-]+):\n    fontFamily: .+\n    fontSize: (\d+)px\n    fontWeight: (\d+)\n    lineHeight: (\d+)px\n    letterSpacing: (-?[\d.]+)', src)}
assert len(TYPE) == 11, len(TYPE)
D = {'name': '태슬 공통 디자인 가이드', 'version': '2.0', 'updated': '2026-12-28', 'source': 'source-vercel.md', 'color': {k: dict(zip(('light', 'dark', 'use', 'from'), v)) for k, v in T.items()}, 'contrast': C, 'type': TYPE,
 'radius': {'sm': 6, 'md': 12, 'lg': 16, 'pill-category': 64, 'pill': 100, 'full': 9999}, 'space': [4, 8, 12, 16, 24, 32, 40, 64, 96, 128], 'breakpoints': [1200, 1024, 768, 640]}
(here/'tokens.json').write_text(json.dumps(D, ensure_ascii=False, indent=2) + '\n')
v = lambda i: ''.join(f'--{k}:{c[i]};' for k, c in T.items())
(here/'common.css').write_text(f'''/* 태슬 공통 디자인 가이드 v2.0. build-tokens.py 가 만든 파일이니 직접 고치지 않는다 */
:root{{color-scheme:light;{v(0)}--scrim:#00000066;--shadow:0 1px 1px #0000000a;--pop:0 8px 24px #0000001f;}}
:root[data-theme=dark]{{color-scheme:dark;{v(1)}--scrim:#000000a6;--shadow:none;--pop:0 0 0 1px #2e2e2e,0 8px 24px #000;}}
''' + (here/'components.css').read_text())
sw = lambda k: ''.join(p.capitalize() if i else p for i, p in enumerate({'t': 'primary', 'on-t': 'on-primary', 'iv': 'inset', 'bd': 'field'}.get(k, k).split('-')))
(here/'TasselTheme.swift').write_text('// 태슬 공통 디자인 가이드 v2.0. build-tokens.py 가 만든 파일이니 직접 고치지 않는다\nimport SwiftUI\n\nenum Tassel {\n    static func hex(_ v: UInt) -> Color { Color(red: Double(v >> 16 & 0xff) / 255, green: Double(v >> 8 & 0xff) / 255, blue: Double(v & 0xff) / 255) }\n'
 + ''.join(f'    static let {sw(k)} = hex(0x{c[0][1:]}) // {c[2]}\n' for k, c in T.items() if 'team' not in k) + '    static let radiusField: CGFloat = 6, radiusCard: CGFloat = 12\n}\n')
doc = here/'DESIGN.md'; s = doc.read_text()
def put(s, k, body): return re.sub(f'(<!-- {k}:start -->).*?(<!-- {k}:end -->)', lambda m: f'{m[1]}\n{body}\n{m[2]}', s, flags=re.S)
s = put(s, 'colors', '| 이름 | 라이트 | 다크 | 쓰임 | 가이드 |\n|---|---|---|---|---|\n' + '\n'.join(f'| `{k}` | {c[0]} | {c[1]} | {c[2]} | {c[3]} |' for k, c in T.items()))
s = put(s, 'contrast', '| 글자·선 | 바탕 | 라이트 | 다크 | 기준 |\n|---|---|---|---|---|\n' + '\n'.join(f"| `{c['fg']}` | `{c['bg']}` | {c['light']} | {c['dark']} | {c['need']} |" for c in C))
s = put(s, 'type', '| 이름 | 크기 | 굵기 | 줄 높이 | 자간 |\n|---|---|---|---|---|\n' + '\n'.join(f"| `{k}` | {t['size']} | {t['weight']} | {t['line']} | {t['track']}px |" for k, t in TYPE.items()))
doc.write_text(s)
for to in sys.argv[1:]: shutil.copy(here/'common.css', pathlib.Path(to)/'common.css'); print('복사:', to)
print('대비 통과', len(C), '쌍, 최저 글자', min(min(c['light'], c['dark']) for c in C if c['need'] == 4.5))
