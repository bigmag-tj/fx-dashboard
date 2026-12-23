import { writeFile } from 'node:fs/promises';
import { rates } from './server.mjs';

const data = await rates();
// 일부만 받은 데이터로 공개 페이지의 정상 데이터를 덮어쓰지 않는다
if (data.sample) throw new Error('ECOS_KEY가 설정되지 않았습니다');
const missing = Object.keys(data.rates).filter((c) => !data.rates[c]?.length);
if (missing.length) throw new Error(`받지 못한 통화: ${missing.join(', ')}`);
await writeFile(new URL('rates.json', import.meta.url), JSON.stringify(data));
console.log(`USD 최신 기준일: ${data.rates.USD.at(-1).date}`);
