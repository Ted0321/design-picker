// 裏で動かした Chrome の後始末。命令は片付けを待たずに終わり、残りはこの番人（別の処理）が済ませる。命令が途中で止められても同じ。
// 消すのは、Chrome が終わったと確かめてから。先に消すと、終わりかけの Chrome が書き戻して、フォルダごと作り直してしまう。
// 触るのは、確実に自分の物だけ。消すのは、自分が作ったその1つのフォルダ。止めるのは、そのフォルダを置き場（--user-data-dir）にして動いている Chrome。確かめられない時は、残す
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ME = fileURLToPath(import.meta.url), WIN = process.platform === 'win32', NAME = /^(ab-chrome|design-shot|dp-chrome)-[A-Za-z0-9]{6}$/, sleep = ms => new Promise(r => setTimeout(r, ms));
// 裏に回った画面も、ふつうの速さで動かす。Chrome は裏の画面の優先度を下げるので、混んだ PC では、裏で測る処理に順番が来なくなる
export const AWAKE = ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];

// 記録。フォルダの中の owner.json に書く。書けなければ、隣に置く（前からあるファイルには書かない）
const note = dir => path.join(dir, 'owner.json');
function mark(dir, o) { const s = JSON.stringify({ app: 'design-picker', ...o }); try { fs.writeFileSync(note(dir), s); } catch (e) { try { fs.writeFileSync(dir + '.why.json', JSON.stringify({ ...o, 印: e.code || e.message }), { flag: 'wx' }); } catch {} } }
// 作った時の番号。同じ名前の別のフォルダに差し替わっていれば、合わない
const idOf = dir => { const s = fs.lstatSync(dir, { bigint: true }); return `${s.dev}:${s.ino}`; };
// 消してよいか。だめなら訳を返す：一時フォルダのすぐ下の、決めた名前の、リンクでない、作った時と同じフォルダだけ
function odd(dir, id) { try { const tmp = fs.realpathSync(os.tmpdir()), name = path.basename(dir); if (!NAME.test(name)) return '決めた名前でない'; if (!fs.lstatSync(dir).isDirectory()) return 'フォルダでない（リンクなど）'; if (fs.realpathSync(dir) !== path.join(tmp, name)) return '一時フォルダのすぐ下でない'; if (idOf(dir) !== id) return '作った時のフォルダと違う'; return ''; } catch (e) { return '確かめられない：' + (e.code || e.message); } }

// 一時フォルダを作り、Chrome を動かす前に番人を付ける。Chrome の置き場は dir の中の p。Windows では、Chrome が自分で作る一時ファイルも dir の中の t に集める（env を Chrome に渡す）。
// keep(ch) の返り値を呼ぶと、Chrome を止め、片付けを待たずに戻る
export function nest(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), name + '-')), t = path.join(dir, 't'), o = { owner: process.pid }; let k; mark(dir, o); if (WIN) fs.mkdirSync(t);
  const lost = e => mark(dir, { ...o, why: '番人を動かせない：' + e.message }), tell = s => { try { k?.stdin.write(s); } catch {} };
  try { k = spawn(process.execPath, [ME, dir, idOf(dir)], { detached: true, windowsHide: true, cwd: os.tmpdir(), stdio: ['pipe', 'ignore', 'ignore'], env: { ...process.env, NODE_OPTIONS: '' } }); k.on('error', lost); k.stdin.on('error', () => {}); k.unref(); k.stdin.unref?.(); o.keeper = k.pid; } catch (e) { lost(e); }
  const keep = ch => { o.chrome = ch.pid; mark(dir, o); ch.once('exit', () => tell('x')); return () => { if (ch.pid && ch.exitCode === null && !ch.signalCode) ch.kill(); ch.unref(); tell('x'); k?.stdin?.end(); }; };
  return { dir, data: path.join(dir, 'p'), env: WIN ? { ...process.env, TEMP: t, TMP: t } : process.env, keep };
}

// この置き場で動いている Chrome を探し、全部の番号を返す。kill なら、それだけを止める。番号は使い回されるので、番号では選ばず、起動した時の引数で選ぶ
const run = (cmd, args, env) => new Promise((ok, no) => execFile(cmd, args, { windowsHide: true, timeout: 30000, maxBuffer: 3e7, env: { ...process.env, ...env } }, (e, out) => e ? no(e) : ok(String(out))));
async function using(data, kill) {
  const want = '--user-data-dir=' + data;
  // 見つけた後に番号が別の処理へ移っても間違えないよう、つかんでから、始まった時刻が同じかを見て止める
  if (WIN) return (await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `$w = $env:DP_WANT.ToLower(); Get-CimInstance Win32_Process -Filter "Name='chrome.exe' or Name='msedge.exe'" | Where-Object { $_.CommandLine -and ($_.CommandLine.Replace('"', '').ToLower() + ' ').Contains($w + ' ') } | ForEach-Object { "$($_.ProcessId)"; if ($env:DP_KILL) { try { $p = [Diagnostics.Process]::GetProcessById($_.ProcessId); $null = $p.Handle; if ([Math]::Abs(($p.StartTime - $_.CreationDate).TotalMilliseconds) -lt 50) { $p.Kill() } } catch {} } }`], { DP_WANT: want, DP_KILL: kill ? '1' : '' })).trim().split(/\s+/).filter(Boolean);
  // 止める直前に、起動した時刻と引数を読み直し、一覧の時と同じ時だけ止める。読めなければ止めない。読み直してから止めるまでに番号が別の処理へ移ることは、わずかに残る（0にはできない）
  const ps = async (...a) => (await run('ps', [...a, '-o', 'pid=', '-o', 'lstart=', '-o', 'args='], { LC_ALL: 'C' })).split('\n').map(l => l.trim().replace(/\s+/g, ' ')), hit = [];
  for (const l of await ps('-xww')) { const m = l.match(/^(\d+) \S+ \S+ \S+ [\d:]+ \d{4} (.*?) (--.*)$/); if (!m || !/chrom|edge/i.test(path.basename(m[2])) || !(m[3] + ' ').includes(want + ' ')) continue; hit.push(m[1]); if (kill) try { if ((await ps('-ww', '-p', m[1]))[0] === l) process.kill(+m[1], 'SIGKILL'); } catch {} } return hit;
}

// 番人の本体：node keeper.mjs <フォルダ> <作った時の番号>
if (process.argv[1] && path.resolve(process.argv[1]) === ME && process.argv[3]) {
  const [dir, id] = process.argv.slice(2), data = path.join(dir, 'p'); let done = false;
  await new Promise(go => { process.stdin.on('data', () => { done = true; }).on('end', go).on('close', go).on('error', go); }); // 親が片付けを頼むか、消えるまで待つ
  let bad = odd(dir, id); if (bad) { console.error(bad); process.exit(3); } // 自分の物と言えない。何も止めず、何も消さない
  const o = (() => { try { return JSON.parse(fs.readFileSync(note(dir), 'utf8')); } catch { return {}; } })(), began = Date.now(), ms = () => Date.now() - began, inside = () => fs.readdirSync(dir).filter(f => f !== 'owner.json'); let tries = 0, asked = done ? 0 : -1e9;
  const log = what => { if (process.env.DP_KEEPER_LOG) try { fs.appendFileSync(process.env.DP_KEEPER_LOG, JSON.stringify({ d: path.basename(dir), ms: ms(), what }) + '\n'); } catch {} }; log(done ? '片付けを頼まれた' : '親が消えた'); // 試験が、片付けの経過を読む
  // 覚えた番号は、「もういない」を知るためだけに使う。使い回されていても「まだいる」に倒れるだけで、止める相手はこれで選ばない
  const gone = pid => { try { process.kill(pid, 0); return false; } catch (e) { return e.code === 'ESRCH'; } };
  // Chrome が終わったか。頼まれてから6秒は自分で終わるのを待ち、過ぎたら、または親が急に消えた時は、止める。探す道具が使えない時は、覚えた番号がもういなければ、終わったとみなす
  const over = async () => {
    const kill = !done || ms() > 6000; if (!kill && o.chrome && !gone(o.chrome)) { o.why = 'Chrome がまだ動いている'; return false; }
    if (WIN && o.chrome && gone(o.chrome) && ms() - asked < (asked > 0 ? 30000 : 6000)) return true; // Windows で一覧を何度も調べると、終わりかけの処理の後始末が長引き、ファイルが放されない。番号で終わったと分かれば、調べるのは片付かない時だけ
    asked = ms(); try { const on = (await using(data, kill)).filter(pid => !gone(+pid)); delete o.halt; // 混んだ Windows では、終わった物がしばらく一覧に残るので、数えない
      if (!on.length) return true; if (kill) o.stopped = [...new Set([...(o.stopped || []), ...on])]; o.why = 'Chrome がまだ動いている：' + on.join('、'); log(o.why); return false; }
    catch (e) { o.halt = '調べられない：' + String(e.message).slice(0, 120); log(o.halt); if (o.chrome && gone(o.chrome)) return true; o.why = 'Chrome が終わったか確かめられない'; return false; }
  };
  // 中身を消し、消えたままかも見る。記録は最後に消す。上限が来たら、残して終わる
  for (let gap = 200; ms() < (Number(process.env.DP_KEEP_MS) || 180000); gap = Math.min(gap * 1.5, 4000)) {
    try {
      if (await over()) {
        tries++; for (const f of inside()) { if (bad = odd(dir, id)) break; const p = path.join(dir, f); if (fs.lstatSync(p).isSymbolicLink()) { bad = f + ' がリンクに替わっている'; break; } await fs.promises.rm(p, { recursive: true, force: true }); } // rm は、中にあるリンクの先へは進まない
        if (bad ||= odd(dir, id)) break; await sleep(600);
        if (inside().length) o.why = 'また書き込まれた：' + inside().join('、');
        else if (WIN || await over()) { if (bad = odd(dir, id)) break; await fs.promises.rm(note(dir), { force: true }); fs.rmdirSync(dir); log('消した'); process.exit(0); } // Windows では、使っている物は消せないので、2度は探さない
      }
    } catch (e) { o.why = `${e.code || e.message} ${e.path ? path.relative(dir, e.path) : ''}`; log(o.why); }
    if (!odd(dir, id)) mark(dir, { ...o, tries, ms: ms() }); await sleep(gap);
  }
  if (bad) { console.error(bad); if (!odd(dir, id)) mark(dir, { ...o, why: bad, tries }); } log('残した：' + (bad || o.why)); process.exit(1); // 残した。訳は owner.json にある
}
