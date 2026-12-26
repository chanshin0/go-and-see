import { noSpace } from './text.mjs';

/**
 * 이름만 보고 가른 종류. 병원의 실제 종별을 확인한 것이 아니다.
 *  hospital  이름에 요양병원(또는 노인전문병원)이 들어 있다
 *  clinic    다른 병원·의원 이름이다. 요양병원인지 이름만으로는 모른다
 *  home      요양원·실버타운·방문요양처럼 병원이 아닌 이름이다
 *  unknown   어떤 곳인지 이름만으로 모르거나, 찾아갈 곳이 아니다(예: "네이버 예약")
 */
export function placeKind(name) {
  const n = noSpace(name).replace(/\([^)]*\)/g, '');
  if (/요양병원|노인전문[가-힣\d]{0,4}병원|시립노인병원|도립노인병원/.test(n)) return 'hospital';
  if (/요양원|요양시설|요양복지원|실버(빌|홈|하우스)|너싱홈|실버타운|시니어타운|실버케어|실버센터|방문요양|재가|복지센터|노인요양센터|요양센터|주야간|주간보호|헤리티지홈/.test(n)) {
    return /의원|병원/.test(n) ? 'clinic' : 'home';
  }
  if (/평가정보|좋은병원찾기|병원동행|좋은병원들/.test(n)) return 'unknown';
  if (/(병원|의원|의료원|한의원)$/.test(n) || /(병원|의료원)[가-힣A-Z]{1,8}점$|병원(시흥|구리)$/.test(n)) return 'clinic';
  return 'unknown';
}

/** 찾아갈 곳으로 고를 수 있는가 */
export const isVisitable = (kind) => kind !== 'unknown';

/** 답 글에서 이름을 찾을 때 쓰는 여러 꼴(띄어쓰기 없음) */
export function nameForms(name) {
  const n = noSpace(name);
  const bare = n.replace(/\([^)]*\)/g, '');
  const forms = new Set([n, bare]);
  const noCorp = bare.replace(/^(의료법인|사회복지법인|재단법인)[가-힣]*?(의료재단|복지재단|재단)/, '');
  if (noCorp.length >= 5) forms.add(noCorp);
  const inside = name.match(/\(([^)]*요양병원)\)/);
  if (inside) forms.add(noSpace(inside[1]));
  return [...forms].filter((f) => f.length >= 3);
}

/** 이름이 겹쳐 같은 곳일 수도 있는 짝. 합치지 않고 알리기만 한다. */
export function core(name, regionWords = []) {
  let n = noSpace(name).replace(/\([^)]*\)/g, '');
  n = n.replace(/^(의료법인|사회복지법인|재단법인)[가-힣]*?(의료재단|복지재단|재단)/, '').replace(/^(재단법인|의료법인)(?=[가-힣]{2,}병원)/, '');
  // "수원요양병원"에서 수원을 떼면 이름이 남지 않는다. 그때는 떼지 않는다.
  for (const w of regionWords) n = n.replace(new RegExp(`^${w}(?!(?:요양|재활|재활요양|노인|노인전문)?(?:병원|요양원)$)(?=[가-힣]{2,}(요양병원|병원|요양원)$)`), '');
  return n;
}

export function findTwins(places, regionWords) {
  const by = new Map();
  for (const p of places) {
    const c = core(p.name, regionWords);
    if (!by.has(c)) by.set(c, []);
    by.get(c).push(p.id);
  }
  const out = {};
  for (const ids of by.values()) if (ids.length > 1) for (const id of ids) out[id] = ids.filter((x) => x !== id);
  return out;
}

/** 주소에 쓰는 이름. 한글은 그대로 둔다. */
export const pathName = (name) =>
  name.normalize('NFC').replace(/[()（）[\]]/g, ' ').replace(/[^0-9A-Za-z가-힣]+/g, '-').replace(/^-|-$/g, '') || 'place';
