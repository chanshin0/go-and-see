# 가서 보세요

AI가 말한 요양병원을, 내일 가서 보고 물을 **수첩**으로 바꾸는 웹 서비스입니다.

주소: https://chanshin0.github.io/go-and-see/

**API를 부르는 곳:** [`src/genrank.mjs`](src/genrank.mjs). `https://www.genrank.com/api/v2`의 `/runs`, `/regions`, `/questions/{slug}/results` 세 주소를 부릅니다. 매주 [`scripts/refresh.mjs`](scripts/refresh.mjs)가 이것으로 답의 원문을 읽고, [`src/lib/derive.mjs`](src/lib/derive.mjs)가 화면에 쓸 것만 뽑아 [`weeks/`](weeks)에 저장하고, [`src/build.mjs`](src/build.mjs)가 화면을 짓습니다. 이 일을 매주 돌리는 작업은 [`.github/workflows/site.yml`](.github/workflows/site.yml)입니다.

![화면 여섯 장: 첫 화면, 빈 줄을 채운 수첩 한 장, 고르기, 가서 볼 것, 견주기, 세어 보니](docs/screens.png)

병원 이름은 그림에서만 흐리게 했고, 붉은 글씨는 보여 주려고 꾸민 것입니다.

부모님을 모실 요양병원을 AI에게 물어보고, 내일 직접 가 보려는 자녀가 전날 밤에 엽니다.

1. **고르기** — 지역을 고르면 지난 네 주 동안 AI들이 이름을 댄 곳이 가나다순으로 나옵니다. 먼저 고르고, 그 아래에서 다음 주에 사라진 이름이나 섞여 나온 요양원처럼 알아 둘 것을 근거와 함께 봅니다.
2. **수첩** — 세 곳까지 담으면, AI가 그 병원을 두고 한 말이 "가서 확인할 물음"이 됩니다. 그 옆에는 AI가 알 수 없는 것(병동의 냄새, 어르신을 부르는 말, 밥때, 호출벨, 밤 근무)이 놓입니다. 입원하신 분의 수를 넣으면 법이 정한 밤 당직 인원의 아래 선이 나오고, 호출벨은 단추로 잽니다. 밤에 거는 전화는 꼭 필요한 두 가지만 묻고, 나머지는 상담실이 문을 연 뒤로 미룹니다. 전화, 지도, 달력, 인쇄로 이어지고 한 번 연 수첩은 전파가 없어도 열립니다.
3. **견주기** — 다녀와서 적은 내 표시와 말이 맨 위에 오고, AI의 말은 맨 아래로 내려갑니다. 형제에게 글로 보낼 수 있습니다.

어느 병원이 좋은지는 말하지 않습니다. AI가 이름을 댄 것은 품질이 아닙니다.

## 왜 만들었나

만든 사람은 깊은 산속 명상치유센터에서 AI 일을 합니다. 찾아보는 일은 AI가 맡고, 사람은 가서 서로를 볼 수 있어야 한다고 믿습니다.

자료를 세어 보니 그럴 까닭이 있었습니다. 수첩이 가서 보시라고 적은 것들이 AI의 답에 나오는지 네 주치 원문에서 모두 찾아보았더니, 어르신을 뭐라고 부르는지, 호출벨이 울린 뒤 얼마 만에 오는지는 거의 적혀 있지 않았습니다. 지금의 수는 사이트의 첫 화면과 "세어 보니"(`/found/`)가 자료에서 바로 셉니다. 그래서 이 서비스는 AI가 말하지 않은 것을 사람이 가서 채우게 하고, 다녀온 사람의 말을 AI의 말 위에 놓습니다.

## 어디를 보면 되나

| 보실 것 | 화면 | 코드 |
|---|---|---|
| GenRank.com API와 원문을 쓰는 방법 | 모든 화면의 자료 | `src/genrank.mjs`, `scripts/refresh.mjs`, `src/lib/derive.mjs`, `src/lib/claims.mjs` |
| 순위 화면에는 없는, 새로 센 사실 | `/`, `/found/`, 지역마다 "이 지역의 답에 없는 말" | `src/lib/unsaid.mjs`, `src/lib/facts.mjs`, 규칙은 `/how/` |
| 출처와 GenRank.com 링크, 측정 주 | 옮긴 말마다, 센 수마다 | `src/pages/layout.mjs`의 `credit`, `src/pages/leaf.mjs`의 `quoteHtml`, `scripts/check-site.mjs` |
| 비었을 때, 느릴 때, 끊겼을 때 | 아래 표 | `src/client/states.js`, `src/client/sw.js`, `test/states.test.mjs` |
| 디자인과 휴대폰 화면 | 모든 화면, `docs/screens.png` | `DESIGN.md`, 그림의 원본 `art/`, `src/client/style.css`, 화면마다 HTML에 넣는 `src/lib/style.mjs`, 잰 값은 `docs/phone.md` |
| 바로 쓰고 다시 오는 것 | `/`에서 동네를 적고 열기, 담아 둔 수첩 이어 쓰기, 새 주 알림 | `src/client/find.js`, `src/client/app.js`의 `resume` |
| AI가 말하지 않은 것을 사람이 채우는 것 | `/`의 수첩 한 장, `/notebook/`의 "가서"와 "견주기" | `src/client/app.js`의 `tryit`과 `board`, `src/lib/questions.mjs` |
| 매주 스스로 갱신하는 것 | 화면마다 측정 주 | `.github/workflows/site.yml`, `tools/rehearse.mjs` |

## 비었을 때, 느릴 때, 끊겼을 때

| 언제 | 화면에 나오는 말 | 코드 |
|---|---|---|
| 화면을 옮기는데 3초가 넘을 때 | 연결이 느립니다. 조금 더 기다려 주세요. 담아 둔 수첩은 전파가 없어도 바로 열립니다. | `src/client/states.js`, `src/client/app.js`의 `moving` |
| 수첩을 만드는데 3초가 넘을 때 | 연결이 느려 수첩을 만드는 데 시간이 걸립니다. 고르신 곳은 그대로 있습니다. | `src/client/app.js`의 `choose` |
| 수첩의 장을 불러오지 못했을 때 | N곳의 장을 불러오지 못했습니다. 다시 눌러 주세요. | `src/client/app.js`의 `choose` |
| 기기의 인터넷이 끊겼을 때 | 인터넷이 끊겼습니다. 담아 둔 수첩은 그대로 쓰실 수 있고, 다른 지역은 연결된 뒤에 열립니다. | `src/client/app.js`의 `network` |
| 끊긴 채 처음 보는 화면을 열 때 | 아직 받아 두지 않은 화면입니다. | `src/client/sw.js`, `src/pages/others.mjs`의 `offlinePage` |
| 끊긴 채 담아 둔 수첩을 열 때 | 수첩이 그대로 열림 | `src/client/sw.js` |
| 찾는 동네가 없을 때 | “○○”에 맞는 지역을 찾지 못했습니다. 시나 구 이름만 적어 보세요. | `src/client/find.js`, `src/client/states.js` |
| 아직 재지 않은 동네일 때 | “거제”의 답은 아직 없습니다. 같은 경남에서 고르실 수 있는 곳입니다. | `src/client/find.js`, `src/client/states.js` |
| 큰 시 안의 구를 적었을 때 | “동남구”만 따로 물은 답은 없습니다. 대신 천안 답을 보실 수 있습니다. | `src/client/find.js`, `src/client/states.js` |
| 그 지역만 새 주의 답을 못 받았을 때 | 지난 주 자료입니다. ○월 ○일 주의 답을 아직 받지 못해, ○월 ○일 주까지의 답으로 보여 드립니다. | `src/pages/region.mjs`, `scripts/refresh.mjs` |
| 갱신이 두 주 넘게 멈췄을 때 | 새 답을 받는 일이 멈춰 있습니다. 이 화면의 답은 ○월 ○일 주의 것입니다. | `src/client/app.js`의 `stale` |
| 지역 자료가 하나도 없을 때 | 지역 자료를 불러오지 못했습니다. 빈 수첩은 그대로 쓰실 수 있습니다. | `src/pages/home.mjs` |
| 옮길 만한 AI의 말이 없는 병원 | 이곳을 두고 옮길 만한 AI의 말은 없습니다. 좋다거나 나쁘다는 뜻이 아닙니다. | `src/pages/leaf.mjs` |
| 고른 곳이 없는 수첩 | 아직 고른 곳이 없습니다 | `src/pages/others.mjs` |
| 브라우저가 저장을 막을 때 | 이 브라우저가 저장을 막고 있어, 창을 닫으면 적은 것이 사라집니다. 인쇄해 두세요. | `src/client/app.js`의 `save` |
| 없는 주소 | 찾는 곳이 없습니다 | `src/pages/others.mjs` |

느림과 끊김을 실제로 일으켜 확인한 결과는 [`docs/phone.md`](docs/phone.md)에 있습니다.

## 자료

출처: [GenRank.com](https://www.genrank.com/ko-kr/c/services-care-senior)

| API 경로 | 쓰는 곳 |
|---|---|
| `GET https://www.genrank.com/api/v2/questions/services-care-senior--{지역}/results?language=ko&week=` | "○○ 요양병원 추천해 줘"에 AI마다 한 답의 원문, 이름, 출처. 화면의 거의 전부 |
| `GET https://www.genrank.com/api/v2/regions?language=ko` | 지역 이름, 동네 이름으로 찾기, 아직 재지 않은 지역 |
| `GET https://www.genrank.com/api/v2/runs?language=ko&scope=regional` | 새 주의 측정이 끝났는지 |

- 응답은 한 번 읽어 저장하고, 화면은 저장한 것으로 짓습니다. 브라우저는 API를 부르지 않습니다.
- 저장소에는 화면을 짓는 데 필요한 만큼만 줄인 자료(`weeks/`: 답마다 어느 것이 나왔는지의 표시, 어느 주에 어느 AI가 이름을 댔는지, 짧게 옮긴 말, 출처의 갈래)만 둡니다. 답의 원문, 순위, 점수는 두지 않습니다. 순위 사이트나 자료집으로 다시 내놓지 않습니다.
- 공식 안내(건강보험심사평가원, 의료법 시행규칙, 법제처)는 링크와 짧은 풀이만 씁니다. 목록과 확인한 날은 `src/lib/official.mjs`에 있습니다. 병원별 공공 자료는 이용 조건을 확인하지 못해 가져오지 않고 링크만 답니다.

## 세는 방법

- **이름**: GenRank.com의 식별값으로 셉니다. 비슷한 이름은 합치지 않고 "따로 있음"이라고 알립니다. 전국을 셀 때만, 겹치는 지역(부산과 해운대)의 같은 이름을 한 곳으로 셉니다.
- **AI**: 같은 회사의 모델 판이 바뀌어도 하나로 셉니다. 두 주를 견줄 때는 두 주에 모두 답한 AI만 씁니다.
- **말**: 어느 병원 이야기인지 확실한 줄에서만, 원문의 글자 그대로 옮깁니다. 조언과 되묻는 말, 모른다는 말, 나쁜 평과 후기, 순위와 지수, 치켜세우는 말, 되지 않는다는 단정은 옮기지 않습니다(`src/lib/claims.mjs`).
- **전화번호**: 한 줄에 번호가 하나일 때만 읽고, 서로 다른 AI 둘 이상이 같은 번호를 적었고, 다른 번호가 나오지 않았고, 이름이 다른 곳에 붙은 적이 없을 때만 싣습니다. 나머지는 숫자 대신 견주기용 표만 `weeks/`에 남기고, 화면에서는 심평원 병원 찾기로 보냅니다.
- **평가 등급**: 숫자를 화면에도 `weeks/`에도 두지 않습니다. AI가 등급을 적었다는 것과, 같은 주에 AI끼리 달랐는지만 남깁니다.
- **"AI가 말하지 않은 것"**: 가서 볼 여섯 가지가 답의 원문에 한 번이라도 나오면 셉니다. 적게 나왔다고 말하려는 것이라 애매하면 나온 쪽에 넣습니다. 비슷하지만 다른 말(직원의 태도, 벨의 위치, 식단)은 따로 셉니다(`src/lib/unsaid.mjs`).
- **"직접 가 보라"**: 가거나 눈으로 보는 말과 권하는 말이 한 문장에 함께 있을 때만 셉니다. 자세한 규칙은 사이트의 "어떻게 세었나"에 있습니다.
- **확인**: 옮긴 말이 모두 원문에 있는지, 이름이 나온 횟수가 API의 `cells_4w`와 같은지 원문이 있는 만큼 맞춰 봅니다(`test/raw.test.mjs`). 매주 갱신 때는 새 주의 원문으로 맞춥니다. 세 지역은 따로 센 값과 맞춥니다.

## 돌려 보기

Node 22 이상이 필요합니다. 저장된 자료가 있어 API 열쇠 없이 됩니다.

```sh
npm ci
npm test
npm run build     # dist/ 에 짓는다. 처음에는 공유 그림을 그리느라 몇 분 걸릴 수 있다 (OG=off 로 끌 수 있음)
npm run check     # 링크, 제목, 출처, 열쇠가 새지 않았는지
npm run serve     # http://localhost:4173/go-and-see/
npm run phone     # Chrome에서 폭 320·375·768·1280을 재고 docs/를 다시 쓴다
npm run rehearse  # 매주 하는 갱신을 가짜 API로 처음부터 끝까지 미리 돌려 본다
```

주소는 `SITE_URL`로 바꿉니다: `SITE_URL=https://chanshin0.github.io/go-and-see npm run build`

## 갱신과 배포

```sh
GENRANK_API_KEY=... npm run refresh
```

새 주의 측정이 끝났을 때만 지역마다 한 번씩 읽습니다. 요청은 54번이라 일요일의 하루 100번 한도 안에서 끝나고, 분당 한도는 응답 머리글을 보고 맞춥니다. 중간에 멈추면 다음 실행이 남은 지역부터 잇습니다. 실패한 지역은 지난 자료를 그대로 쓰고 화면에 그렇게 적습니다.

`.github/workflows/site.yml`이 일요일 아침과 월요일 낮에 갱신하고 GitHub Pages에 올립니다. Pages 설정(Source: GitHub Actions)이 필요합니다. 저장소 비밀값 `GENRANK_API_KEY`가 아직 없으면 갱신만 건너뛰고 저장된 자료로 짓습니다. 갱신이 실패해도 지난 자료로 짓고, 실패는 이 저장소의 Issue로 알립니다.

## 한계

- 요양병원인지 요양원인지는 이름만 보고 나눴습니다.
- 말을 뽑는 규칙은 놓치는 쪽으로 만들었습니다. 답에 있는데 수첩에 없는 말이 있습니다.
- AI가 한 말이 사실인지는 확인하지 않았습니다. 그래서 물음으로 바꿉니다.
- 적은 것은 브라우저의 저장 공간에만 있습니다. 지우면 되살릴 수 없습니다.
- 의학적 조언이 아닙니다.

## 고칠 것, 빼 달라는 말씀

[Issues](https://github.com/chanshin0/go-and-see/issues)에 병원 이름과 화면 주소를 적어 주세요. 누구나 볼 수 있는 자리이니 전화번호나 환자 이야기는 적지 말아 주세요.

## 만든 도구와 라이선스

- 코드는 [MIT](LICENSE).
- AI 도구: Claude Code(Anthropic). 코드, 시험, 화면 글의 초안, 그림을 뽑는 장면 코드(Blender 파이썬), 문서를 만드는 데 썼습니다. 그림을 그려 주는 AI는 쓰지 않았습니다. 무엇을 만들지와 지킬 것은 사람이 정했습니다. 서비스가 도는 동안에는 AI를 부르지 않습니다.
- 글꼴: [IBM Plex Sans KR](https://github.com/IBM/plex), [나눔손글씨 펜](https://hangeul.naver.com/font). SIL Open Font License 1.1. 공유 그림을 그리는 글꼴 파일은 `assets/og-fonts/`에 라이선스와 함께 있습니다.
- 그림: 식탁, 등불, 수첩, 찻잔은 모두 [`art/`](art)의 코드로 만든 장면을 Blender로 뽑은 것입니다. 남의 사진이나 모형은 없습니다.
- 라이브러리: [@resvg/resvg-js](https://github.com/yisibl/resvg-js)(공유 그림, MPL-2.0), [Fontsource](https://fontsource.org).
