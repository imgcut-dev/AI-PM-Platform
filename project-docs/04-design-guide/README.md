# 04-design-guide

| 파일 | 내용 |
|---|---|
| DESIGN.md | 디자인 규칙 요약 v0.3(원칙, 색, 글자, 컴포넌트, 상태, 빈·오류 화면, 말투) |
| tokens.json | 값의 정본 |

## 디자인 캔버스
- 링크: https://claude.ai/artifact/PwtR4m9JGPDMBE9wsf1AcS (비공개, 공유 메뉴에서 열어야 다른 사람이 볼 수 있음)
- 소스 백업: `../05-design-canvas/project/` (화면 35개 `.dc.html` + `canvas.json`), 공통 스타일 `../05-design-canvas/blogx.css`(현재 사용), `app.css`(v0.1 주황 톤, 보관용)
- 구성: v2.3 가이드 3화면 + 플랫폼 32화면 = 35화면
- 주의: 35화면 모두 `/_blob/f9584755864471a318690703a52a20e3`(blogx.css)를 쓴다. 이 파일을 고치면 다시 업로드하고 모든 화면의 링크를 새 주소로 바꿔야 한다.

## 화면 목록 대비 점검 (노션 13단계 기준, 아직 없는 화면)
시장 분석 · 기획(시나리오·IA·정책) · 디자인(와이어프레임·시안) · 회고 · 다음 반복 · AI 활용 공통 원칙. 빈 화면·오류 화면은 규칙(DESIGN.md 8장)만 있고 시안이 없음. 모바일 화면은 이번 범위에서 제외.

## 동작 시안
- 위치: `../06-design-mockup-html/index.html` (서버 없이 브라우저로 열기). 설명과 체크리스트는 그 폴더의 README.md, design-apply-checklist.md.
