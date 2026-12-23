import http from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const PORT = 5178;
const envFile = fileURLToPath(new URL('.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);
const KEY = process.env.ECOS_KEY?.trim() || 'sample';
const SAMPLE = KEY === 'sample';

// 한국은행 ECOS 731Y001(주요국 통화의 대원화환율, 일별)의 항목 코드
const ITEMS = {
  USD: '0000001', EUR: '0000003', JPY: '0000002', CNY: '0000053',
  GBP: '0000012', AUD: '0000017', CAD: '0000013', HKD: '0000015',
};

export function toRows(body) {
  if (body.RESULT) throw new Error(`ECOS: ${body.RESULT.MESSAGE}`);
  return body.StatisticSearch.row.map(({ TIME, DATA_VALUE }) => {
    const rate = Number(DATA_VALUE);
    if (!/^\d{8}$/.test(TIME) || !(rate > 0)) throw new Error('ECOS 응답 형식이 예상과 다릅니다');
    return { date: TIME.replace(/(....)(..)(..)/, '$1-$2-$3'), rate };
  });
}

// 실행 PC의 시간대와 무관하게 한국 날짜를 쓴다
const kstDay = (daysAgo) =>
  new Date(Date.now() + 9 * 3600_000 - daysAgo * 86400_000).toISOString().slice(0, 10).replaceAll('-', '');

async function history(item) {
  // 샘플 키는 한 번에 10건까지만 허용되므로 10영업일 이내로 조회한다
  const [count, days] = SAMPLE ? [10, 13] : [400, 370];
  const res = await fetch(
    `https://ecos.bok.or.kr/api/StatisticSearch/${encodeURIComponent(KEY)}/json/kr/1/${count}/731Y001/D/${kstDay(days)}/${kstDay(0)}/${item}`,
    { signal: AbortSignal.timeout(15_000) },
  );
  if (!res.ok) throw new Error(`ECOS 응답 오류 (${res.status})`);
  return toRows(await res.json());
}

export async function rates() {
  const codes = Object.keys(ITEMS);
  const results = await Promise.allSettled(codes.map((c) => history(ITEMS[c])));
  const failed = results.filter((r) => r.status === 'rejected');
  failed.forEach((r) => console.error(r.reason.message));
  if (failed.length === codes.length) throw failed[0].reason;
  return {
    sample: SAMPLE,
    rates: Object.fromEntries(codes.map((c, i) => [c, results[i].value ?? null])),
  };
}

if (import.meta.main) {
  http.createServer(async (req, res) => {
    const send = (status, type, body) => {
      res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store' });
      res.end(body);
    };
    try {
      if (req.url === '/') return send(200, 'text/html', await readFile(new URL('index.html', import.meta.url)));
      if (req.url === '/rates.json') return send(200, 'application/json', JSON.stringify(await rates()));
      send(404, 'text/plain', '없는 주소입니다');
    } catch (e) {
      console.error(e.message);
      send(502, 'application/json', JSON.stringify({ error: e.message }));
    }
  }).listen(PORT, '127.0.0.1', () => console.log(`환율 대시보드: http://localhost:${PORT} (종료: Ctrl+C)`));
}
