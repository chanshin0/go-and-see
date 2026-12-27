# 비었을 때, 느릴 때, 끊겼을 때

말은 `src/client/states.js` 한 곳에 두고, 저마다 다르게 씁니다.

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

느림과 끊김을 실제로 일으켜 확인한 결과는 [`phone.md`](phone.md)에 있습니다.
