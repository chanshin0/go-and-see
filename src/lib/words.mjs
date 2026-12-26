/** 받침에 맞춰 조사를 고른다. 한글이 아니면 받침이 없는 것으로 본다. */
const last = (w) => {
  const c = String(w).replace(/[^가-힣0-9A-Za-z]+$/, '').at(-1) || '';
  if (/[가-힣]/.test(c)) return (c.charCodeAt(0) - 0xac00) % 28;
  if (/[013678LMNR]/.test(c)) return c === '1' || c === '7' || c === '8' || c === 'L' || c === 'R' ? 8 : 1;
  return 0;
};
export const eunNeun = (w) => w + (last(w) ? '은' : '는');
export const iGa = (w) => w + (last(w) ? '이' : '가');
export const eulReul = (w) => w + (last(w) ? '을' : '를');
export const waGwa = (w) => w + (last(w) ? '과' : '와');

export function weekWord(w, year = false) {
  if (!w) return '아직 잰 주 없음';
  const [y, m, d] = w.split('-').map(Number);
  return `${year ? `${y}년 ` : ''}${m}월 ${d}일 주`;
}
export const comma = (n) => Number(n).toLocaleString('ko-KR');
const COUNT = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
export const howMany = (n, unit) => (n >= 1 && n <= 10 ? `${COUNT[n]} ${unit}` : `${comma(n)}${unit}`);
