import { cleanLine, excerptAround, noSpace } from './text.mjs';
import { nameForms } from './places.mjs';

/** 옮기지 않는 말: 나쁜 평이나 소문. 병원을 깎아내릴 수 있고 확인할 길이 없다. */
export const HARSH = /불만|불친절|나쁨|나쁜|악취|냄새|논란|미흡|아쉬|지적|편차|엇갈|처분|위반|부정적|방치|학대|사망|사고|소송|별점|평점|후기|리뷰|부족|낮은 편|하위|최하|비위생|열악|불편|민원|소음|혼재|단점|폐업|폐원|휴업|영업|주의|★|☆|review/i;
/** 옮기지 않는 말: 되지 않는다, 없다, 멀다 같은 단정. 틀리면 병원에 해가 된다. */
export const DENY = /불가|금지|없음|없습니다|없는|없고|없다|안 ?됨|안 ?되|못 ?하|어렵|어려|멀[고어다]|좁|제한|노후|비싸|비싼|비용이|무료|작은 편|적은 편|편입니다|편이|미운영|미등록|있었|않/;
/** 옮기지 않는 말: 병원에 대한 말이 아니라 묻는 사람에게 하는 말(조언, 되묻기, 더 해 주겠다는 말)이거나, 모른다는 말 */
export const ADVICE = /세요|십시오|바랍니다|권장|권해|권합|추천|물어|문의|상담을|상담 ?후|상담 ?시|확인이 필요|확인 필요|확인하|확인해|확인도|재확인|찾지 못|확인되지|확인할|정보가|여부|이라면|다면|라면|하면|면 좋|경우|필요하|필요한 분|우선|좋을|비교|살펴|찾는|찾으|원하|원할|달라집|달라질|달라지|따라 다|차이가|고르|골라|좋습니다[.]?$|중요|필수|병원들|곳들|후보|선택|고려|추려|드릴|드려|드립|드리겠|알려|말씀|주시|궁금|정리해|정리한|찾아 ?드|도와|안내해|까요|나요|할까|괜찮|맞는지|맞을|적합|분이면|분이라|분께|분들께|어르신이라|환자라|이신|하신|계시|기준으로|답변|질문|검색|조건|목록|아래|위 병원|참고|예:|예를|한눈에|요약|보입니다|보여요|듯|수 있어|수도 있|것 같|추정|알려져|합니다만|지만/;
/** 옮기지 않는 말: 순위나 지수. 이름이 많이 나온 것을 병원의 좋고 나쁨처럼 읽히게 한다. */
export const RANK = /gen ?rank|젠랭크|medieus|메디우스|순위|지수|랭킹|랭크|점수|상위|top ?\d|\d+ ?위(?![가-힣])|\d+위|\d+(\.\d+)? ?점|언급|AI ?(가|의|들|추천|답)|\d ?배|백분위|노출/i;
/** 옮기지 않는 말: 평가 등급과, 광고로 읽힐 만한 치켜세움 */
export const BOAST = /등급|평가|우수|최고|최상|최우수|최신|최대|최초|최적|유일|검증|신뢰|믿을|뛰어|탁월|훌륭|명품|프리미엄|고급|완벽|손꼽|인정받|인정 ?받|수상|선정|지정|인기|유명|선도|압도|앞선|앞서|높은|높습|높은 편|강점|강한|강합|장점|돋보|특화된 최|독보|전국 ?\d|호평|만족|평판|평이|입소문|정평|자랑|품질|질 높|수준|표준|모범|거점|대표|호텔|철저|충실|촘촘|탄탄|풍부|체계적|안정적|효과적|효율적|최선|잘 갖|평을|평 ?좋|좋은|좋고|좋으|편리|편의성|유리|정돈|전망|만족|적극|차별|노하우|명의|저명|가장|많은 곳|잘 되|잘 세팅|알찬|양호|눈에 띔|무난|폭넓|자리매김|오랜|주력|골든타임|규모가 큰|VIP|넓은 규모/;

const GRADE_CTX = /평가|심평원|적정성|심사평가원/;
const GRADE_SKIP = /항목|약\s*품목|간호\s*등급|등급\s*(여부|인지|이상|부터|기준|제도|으로 나|별)|장기요양|[1-5]\s*[~～-]\s*[1-5]\s*등급|1등급\s*(병원|기관)\s*(목록|명단)/;

/** 말의 갈래 */
export const TOPICS = {
  kind: /친절|다정(?:하|한 )|따뜻한|가족 ?같은|세심한 (?:\S+ )?(?:돌봄|간호|케어|응대)/,
  // 자연환경이나 동네를 두고 한 말은 병원 안이 깨끗하다는 말이 아니다
  clean: /(?<!자연 친화적인 |조용하고 )(쾌적|청결|깨끗|깔끔)(?![가-힣]*\s*(자연|주변|숲|공기|전원|산책))|위생적/,
  dialysis: /투석|인공신장/,
  rehab: /재활|물리치료|작업치료|도수치료/,
  dementia: /치매|인지 ?(기능|재활|프로그램)/,
  cancer: /암\s?(요양|환자|재활|치료|면역|전문|케어|수술)|항암|고주파|온열/,
  night: /24시간(?! ?상담)|(?<!주)야간|(?<!보호자 )상주|당직|응급/,
  care: /간병/,
  meal: /식사|식단|영양사|영양 ?관리|식이|조리/,
  skin: /욕창|낙상|와상/,
  hospice: /호스피스|완화의료|임종/,
  korean: /한방|한의(?:학|사|과|원)|침구|한약/,
  cert: /인증/,
  staff: /전문의|의사 ?(수|\d)|간호사 ?(수|\d)/,
  room: /병실|\d인실|산책|정원이|옥상/,
  visit: /면회\s*(시간|제한|예약|규정|가능|방식)|방문 면회/,
};

// 010 번호는 개인 것일 수 있어 옮기지 않는다
const PHONE = /(?<![\d-])(0(?:2|[3-6]\d|70)[)\-. ]{1,2}\d{3,4}-\d{4}|1[568]\d\d-\d{4})(?![\d-])/g;
const BEDS = /(?<!\d)(\d{2,4})\s*(?:개의?\s*)?병상|병상(?:\s*수)?(?:\s*[:은는이가]?)?\s*(?:총\s*|약\s*)?(\d{2,4})\s*(?:개|병상|석)/g;
const PUBLIC_PHONE = /^(1644-2000|1577-1000|1577-0199|1661-|129$)/;

const GENERIC = /^(일반|지역|전문|인근|위의?|재활|암|공립|시립|도립|국립|구립|공공|해당|여러|좋은|주요|추천|각|이|그|두|세|한방|양방|양한방|노인|노인성질환|치매|요양|요양형|노인전문|대형|중형|소형|우수|근처|다른|모든|일부|대표|특정|가까운|시내|개별|등급|1등급|대상|후보|만한|주변|관내|중심|의료|민간|종합|대학|대학교|상급종합|상급|협력|연계|급성기|회복기|병원급|한|본|동일|당|전문의료|및|또는|투석|혈액투석|요양병원|요양원|병원|의료기관)+$/;
const FACILITY = /([가-힣A-Za-z0-9]{1,})(요양병원|요양원|한방병원|재활병원|노인전문병원|전문병원|노인병원|병원|의료원|한의원|의원|실버타운|요양센터)/g;

/** 이 줄이 목록에 없는 다른 병원을 말하는가. "수원요양병원 추천"처럼 지역만 붙은 말도 남의 이름으로 본다. */
function namesStranger(rest) {
  return [...rest.matchAll(FACILITY)].some((m) => !GENERIC.test(m[1]) && !GENERIC.test(m[0]));
}

function makeFinder(entities) {
  const forms = [];
  for (const e of entities) for (const f of nameForms(e.name)) forms.push([f, e.id]);
  forms.sort((a, b) => b[0].length - a[0].length);
  return (text) => {
    let t = noSpace(text);
    const ids = new Set();
    for (const [f, id] of forms) {
      if (t.includes(f)) {
        ids.add(id);
        t = t.split(f).join('\u0001');
      }
    }
    return { ids: [...ids], stranger: namesStranger(t) };
  };
}

/**
 * 답 하나를 "이 병원에 대한 조각"으로 나눈다.
 * 어느 병원 이야기인지 확실하지 않은 줄은 버린다. 놓치는 것이 잘못 붙이는 것보다 낫다.
 */
export function fragments(responseText, entities) {
  const find = makeFinder(entities);
  const out = [];
  let block = null; // { id, by: 'heading' | 'item', indent }
  let header = null;
  let row = '';
  const push = (text, id, urls, col, solo = true, near = true) => {
    // phones: 이 줄에 적힌 전화번호의 수. 둘 이상이면 어느 병원 것인지 확신할 수 없다.
    if (text.trim()) out.push({ text: text.trim(), id, urls, solo, near, phones: phonesIn(row).length, ...(col ? { col } : {}) });
  };
  for (const raw of String(responseText || '').split('\n')) {
    const { text: line, urls } = cleanLine(raw);
    if (!line.trim()) continue;
    row = line;
    if (/^\s*[-|: ]+$/.test(line)) { if (!line.includes('|')) block = null; continue; }

    // 표
    const pipes = (line.match(/\|/g) || []).length;
    if (pipes >= 2) {
      const cells = line.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
      const named = cells.map((c) => find(c));
      const head2 = [...new Set(named.slice(0, 2).flatMap((n) => n.ids))];
      const all = [...new Set(named.flatMap((n) => n.ids))];
      if (all.length === 0) { if (!header && !named.some((n) => n.stranger)) header = cells; continue; }
      const id = head2.length === 1 ? head2[0] : all.length === 1 ? all[0] : null;
      if (!id) continue;
      cells.forEach((c, i) => {
        if (!c || c === '-' || c === '—') return;
        if (named[i].stranger || named[i].ids.some((x) => x !== id)) return;
        push(c, id, urls, header && header.length === cells.length ? header[i] : undefined);
      });
      continue;
    }
    header = null;

    const indent = line.match(/^\s*/)[0].length;
    const heading = /^\s*#{1,6}\s/.test(line);
    const item = /^\s*([-*•]|\d+[.)])\s/.test(line);
    const body = line.replace(/^\s*(#{1,6}\s|[-*•]\s+|\d+[.)]\s+)*/, '');
    const { ids, stranger } = find(body);

    if (heading) {
      block = ids.length === 1 && !stranger ? { id: ids[0], by: 'heading' } : null;
    } else if (block?.by === 'item' && indent <= block.indent) {
      block = null;
    }
    if (ids.length === 1 && !stranger) {
      if (!heading && item && !(block?.by === 'heading' && block.id === ids[0])) block = { id: ids[0], by: 'item', indent };
      for (const s of sentences(body)) {
        const f = find(s);
        if (!f.stranger) push(s, ids[0], urls);
      }
    } else if (ids.length === 0 && !stranger && block) {
      for (const s of sentences(body)) push(s, block.id, urls, undefined, true, false);
    } else if (ids.length > 1) {
      for (const s of sentences(body)) {
        const f = find(s);
        if (f.ids.length === 1 && !f.stranger) push(s, f.ids[0], urls, undefined, false);
      }
      if (item) block = null;
    } else if (stranger && (item || heading)) {
      block = null;
    }
  }
  return out;
}

const sentences = (s) => s.split(/(?<=[.!?])\s+(?=\S)|\s*[|｜]\s*/).filter(Boolean);

/** 이 말이 평가 등급을 적었는가. 값은 돌려주되 화면과 자료에는 남기지 않는다. */
export function gradesIn(text, col = '') {
  const ctx = GRADE_CTX.test(text) || GRADE_CTX.test(col);
  if (!ctx || GRADE_SKIP.test(text)) return [];
  // "의사 인력과 간호 인력은 각각 1등급"은 종합 평가 등급이 아니다
  const t = text.replace(/(의사|간호|인력|구조|진료)[^,.]{0,24}?[1-5]\s*등급/g, (m) => ' '.repeat(m.length));
  return [...new Set([...t.matchAll(/(?<![\d.])([1-5])\s*등급/g)].map((m) => m[1]))];
}

/** 줄에 적힌 전화번호. 팩스와 심평원 같은 대표번호는 뺀다. */
export function phonesIn(text) {
  const out = [];
  for (const m of String(text).matchAll(PHONE)) {
    if (/팩스|FAX/i.test(text.slice(Math.max(0, m.index - 6), m.index))) continue;
    const v = m[1].replace(/[). ]+/g, '-').replace(/-+/g, '-').replace(/^0\d{1,2}-(?=1[568]\d\d-)/, '');
    if (!PUBLIC_PHONE.test(v) && !out.includes(v)) out.push(v);
  }
  return out;
}

/** 표의 칸 이름을 함께 옮겨도 되는가 */
export const plainCol = (col) => (col && !/등급|추천|평가|순위|포인트|확인|기준|우수|강점|[?]/.test(col) && col.length <= 16 ? col : '');

/** 옮겨도 되는 말인가. 걸리는 낱말이 하나라도 있으면 그 문장을 통째로 버린다. */
const MANY = /[가-힣]면 ?[—–:]|때$|검토|가능성|→|[:—–] ?\S*(병원|의원)[.]?$|Bing|naver|네이버|이력|\d{1,3},\d{3} ?원|만 ?원|병실료|비급여|^다만|입사자|임직원|채용|연동|선호|카테고리|웹페이지|블로그|Health|요양병원 등이|의견|^\S+$|오래된|(두|세|네|다섯|여러) ?곳|모두 |각각|둘 다|웹 ?결과|기준\)|이번 주말/;
export const quotable = (text) => ![HARSH, DENY, ADVICE, RANK, BOAST, MANY].some((re) => re.test(text));

/**
 * 조각 하나에서 확인할 말을 뽑는다.
 * 전화번호와 등급은 옮긴 말 없이 k와 v만 돌려준다. 등급의 v는 견주는 데만 쓰고 저장하지 않는다.
 */
export function claimsFrom(frag) {
  const { text, col = '', phones = phonesIn(text).length } = frag;
  const out = [];
  // 한 줄에 번호가 하나뿐일 때만 그 병원의 번호로 본다
  if (phones === 1 && !/또는|혹은/.test(text)) for (const v of phonesIn(text)) out.push({ k: 'phone', v });
  if (!/등급\s*(여부|인지)|다를 수|확인되지|찾지 못/.test(text)) {
    const g = gradesIn(text, col);
    if (g.length === 1) out.push({ k: 'grade', v: g[0] });
  }
  if (HARSH.test(text)) return { claims: out, withheld: true };
  // 이름뿐이거나, "재활 중심: ○○병원"처럼 갈래 뒤에 이름을 댄 줄은 그 병원이 한다는 말이 아니다
  const colon = text.search(/[:—–]/);
  const named = text.search(/[가-힣]{2,}(병원|의원|요양원)/);
  if (/(병원|업체|시설|기관|장소)명|이름/.test(col) || (text.length < 9 && !col) || (colon > 0 && named > colon)) return { claims: out, withheld: false };
  if (!quotable(text)) return { claims: out, withheld: false };
  const add = (k, v, at, end) => out.push({ k, ...(v ? { v } : {}), ...cut(excerptAround(text, at, end)) });
  // 전화번호가 든 말은 옮기지 않는다. 번호는 확인한 것만 따로 보인다.
  if (/\d{3,4}-\d{4}/.test(text)) return { claims: out, withheld: false };
  const b = [...text.matchAll(BEDS)];
  if (b.length === 1) add('beds', b[0][1] || b[0][2], b[0].index, b[0].index + b[0][0].length);
  // "친절요양병원", "새봄재활병원"처럼 이름에 든 낱말은 그 병원에 대한 말이 아니다
  const bare = text.replace(/자연 ?(친화|환경|속|경관)|숲|바다|공원|근교|주변 환경|공기/.test(text) ? /쾌적|깨끗|청결/g : /$^/, (w) => ' '.repeat(w.length)).replace(/[가-힣A-Za-z0-9]+(요양병원|병원|요양원|의원|암요양센터|시니어타운|실버케어|요양시설|요양센터)/g, (w) => ' '.repeat(w.length));
  for (const [k, re] of Object.entries(TOPICS)) {
    const m = bare.match(re);
    if (m) add(k, null, m.index, m.index + m[0].length);
  }
  return { claims: out, withheld: false };
}

const cut = ({ x, head, tail }) => ({ x: x.replace(/ \d{1,2}[.]?$/, ''), ...(head ? { h: 1 } : {}), ...(tail ? { t: 1 } : {}) });

/**
 * 답이 묻는 사람에게 "직접 가서 보라"고 했는가. 한 문장 안에 셋이 모두 있어야 센다.
 *  1) 가거나 눈으로 보는 말: 직접 방문, 둘러보기, 눈으로 확인
 *  2) 권하는 말: ~하세요, 권합니다, 좋습니다, 중요합니다
 *  3) 아래 NOT_GO에 걸리지 않을 것: 전화로도 된다는 말, 누리집 방문, 다니기 편한 위치 이야기, 방문요양
 */
const W = String.raw`(?:(?!전화|문의|확인|상담(?![·,]?\s*방문)|검색|조회|비교|체크|연락|건강)[^\s.]+\s+)`;
const GO = new RegExp([
  String.raw`직접\s*${W}{0,4}?(?:상담·)?(?:방문(?! ?전| ?접수|하기)|내원|가\s?보|가서|찾아가|둘러|살펴)`,
  String.raw`눈으로\s*(?:직접\s*)?(?:확인|보|살)`,
  String.raw`둘러\s?보`,
  String.raw`(?:현장|비교)\s*방문`,
  String.raw`방문(?:해|하여|해서|하셔서)\s+${W}{0,8}?(?:보시|보세|보는|비교|살|확인)`,
  String.raw`방문해\s?보(?:세|시)`,
  String.raw`(?:시설|병실|병동|환경|응대|인력|분위기|재활실|규칙|체계)[^\s.]*\s+직접\s*보(?:세|시|는|고)`,
].join('|'));
const URGE = /세요|십시오|시오|권합|권해|권장|권하|추천|바랍|좋습|좋아요|좋은 방법|좋겠|필요합|필수|중요|확실|정확|안전합|안전해|편이|낫습|도움이|보시길|보시기|시는 걸|하시는 것/;
const NOT_GO = /방문하거나|방문[^.]{0,6}(또는|이나)\s*전화|전화(나|\s*또는|\s*혹은)\s*(직접\s*)?(현장\s*)?방문|전화 및 방문|방문할 계획|방문해야 하는지|편리해요|해 볼 수 있습니다|방문\s*(요양|간호|진료|목욕)|(홈페이지|누리집|사이트|플레이스)[^.]{0,8}방문/;
export function adviceToGo(responseText) {
  for (const raw of String(responseText || '').split('\n')) {
    const { text } = cleanLine(raw);
    for (const s of sentences(text.replace(/^\s*(#{1,6}\s|[-*•]\s+|\d+[.)]\s+)*/, ''))) {
      const m = s.match(GO);
      if (!m || !URGE.test(s.slice(m.index)) || NOT_GO.test(s)) continue;
      // "자주 찾아가기 좋은 위치"처럼 다니기 편한지를 말한 것은 가서 보라는 말이 아니다
      if (/자주|수월|편한|편리|가까운 (곳|위치)/.test(s.slice(Math.max(0, m.index - 4), m.index + m[0].length))) continue;
      const q = excerptAround(s, m.index, m.index + m[0].length, 96);
      // 센 수에는 넣되, 병원 이름·등급·순위·후기가 든 문장은 옮기지 않는다
      return /등급|후기|평점/.test(q.x) || RANK.test(q.x) || namesStranger(q.x) ? { hide: 1 } : cut(q);
    }
  }
  return null;
}
