// 試験を順に全部動かす。1つが落ちても最後まで進み、結果をまとめて出す。
//   node tests/all.mjs          全部（Chrome か Edge と Node 22 以上が要る）
//   node tests/all.mjs --quick  ブラウザの要らないものだけ
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../tools/lib.mjs';
const quick = process.argv.includes('--quick'), rows = [];
const jobs = [['repo'], ['deal'], ['server'], ...(quick ? [] : [['browser'], ['choice'], ['designs'], ['designs', 'a'], ['designs', 'b'], ['designs', '', '390']])];
for (const [name, ...args] of jobs) {
  console.log(`\n===== ${name} ${args.join(' ')}`);
  const began = Date.now(), r = spawnSync(process.execPath, [path.join(ROOT, 'tests', name + '.mjs'), ...args], { stdio: 'inherit' });
  rows.push(`${r.status ? '×' : '○'} ${name} ${args.filter(Boolean).join(' ')}（${Math.round((Date.now() - began) / 1000)}秒）`);
}
console.log('\n' + rows.join('\n'));
process.exit(rows.some(r => r.startsWith('×')) ? 1 : 0);
