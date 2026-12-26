// GenRank.com API를 부르는 곳은 이 파일 하나다.
//
//   GET https://www.genrank.com/api/v2/runs                       새 주의 측정이 끝났는가
//   GET https://www.genrank.com/api/v2/regions                    지역 이름, 동네 이름, 아직 재지 않은 지역
//   GET https://www.genrank.com/api/v2/questions/{slug}/results   "○○ 요양병원 추천해 줘"에 AI마다 한 답의 원문, 이름, 출처
//
// 응답이 가는 길
//   scripts/refresh.mjs   매주 이 파일의 세 함수를 부른다(.github/workflows/site.yml)
//   → src/lib/derive.mjs  답의 원문에서 이름, 옮길 말, 출처의 갈래, 말하지 않은 것을 뽑는다
//   → weeks/              뽑은 것만 네 주치 저장한다. 원문은 저장하지 않는다
//   → src/build.mjs       저장한 것을 세어 화면(src/pages/)을 짓는다
// 브라우저는 API를 부르지 않는다. 열쇠는 환경 변수 GENRANK_API_KEY로만 받는다.

const RUNS = 'https://www.genrank.com/api/v2/runs';
const REGIONS = 'https://www.genrank.com/api/v2/regions';
const results = (slug) => `https://www.genrank.com/api/v2/questions/${slug}/results`;

/** 이 서비스가 읽는 질문의 갈래: 요양원 및 요양병원 */
export const LEAF = 'services-care-senior';

/** 최근에 끝난 측정 주들 */
export const getRuns = (api) => api.get(`${RUNS}?language=ko&scope=regional&weeks=3`).then((r) => r.runs);
/** 지역 모두 */
export const getRegions = (api) => api.get(`${REGIONS}?language=ko`).then((r) => r.regions);
/** 한 지역의 질문에 AI들이 그 주에 한 답 */
export const getResults = (api, region, week) => api.get(`${results(`${LEAF}--${region}`)}?language=ko&week=${week}`);

/**
 * 요청을 보내는 손. 한도(분당, 하루)를 응답 머리글에서 읽어 맞추고, 느리거나 막히면 기다렸다 다시 묻는다.
 * GENRANK_API_BASE는 갱신을 미리 돌려 볼 때만 쓴다(tools/rehearse.mjs).
 */
export function client({ key, fetchImpl = fetch, wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.log, base = process.env.GENRANK_API_BASE }) {
  let gap = 6600; // 분당 10번으로 시작하고, 응답 머리글이 더 허락하면 줄인다
  let left = Infinity;
  const hide = (s) => String(s).split(key).join('[가림]').replace(/grk_[A-Za-z0-9_-]+/g, '[가림]');
  return {
    left: () => left,
    async get(address) {
      const url = base ? address.replace('https://www.genrank.com/api/v2', base) : address;
      const what = new URL(address).pathname;
      for (let i = 0; i < 4; i += 1) {
        let res;
        try {
          res = await fetchImpl(url, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(45000) });
        } catch (e) {
          log(hide(`${what}: ${e.name}. 다시 시도합니다.`));
          await wait(5000 * (i + 1));
          continue;
        }
        const per = Number(res.headers.get('x-ratelimit-limit'));
        if (per > 0) gap = Math.ceil(60000 / per) + 300;
        const q = res.headers.get('x-quota-remaining');
        if (q !== null && q !== undefined && q !== '') left = Number(q);
        if (res.ok) { await wait(gap); return res.json(); }
        const body = await res.json().catch(() => ({}));
        if (body.code === 'QUOTA_EXCEEDED') { left = 0; throw new Error('QUOTA'); }
        if (res.status === 429 || res.status === 503) {
          const s = Math.min(Number(res.headers.get('retry-after')) || 20, 90);
          log(`${what}: ${res.status}. ${s}초 기다립니다.`);
          await wait(s * 1000);
          continue;
        }
        throw new Error(hide(`${res.status} ${body.code || ''}`));
      }
      throw new Error('여러 번 시도했지만 답이 없음');
    },
  };
}
