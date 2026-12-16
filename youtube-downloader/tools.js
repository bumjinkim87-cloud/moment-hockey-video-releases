// Runs yt-dlp (with ffmpeg + deno beside it) for the window.
const { app } = require('electron');
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const exe = name => (process.platform === 'win32' ? name + '.exe' : name);

// Bundled programs live in Resources/bin of the .app; in dev mode in ./bin.
function bundledDir() {
  return app.isPackaged ? path.join(process.resourcesPath, 'bin') : path.join(__dirname, 'bin');
}

function ffmpegPath() {
  let p = require('ffmpeg-static');
  if (p) p = p.replace('app.asar', 'app.asar.unpacked');
  return p;
}

// yt-dlp is copied to the user's folder so it can update itself (YouTube changes often).
function userBin() { return path.join(app.getPath('userData'), 'bin'); }

function unquarantine(p) {
  if (process.platform !== 'darwin' || !p) return Promise.resolve();
  return new Promise(res => execFile('/usr/bin/xattr', ['-dr', 'com.apple.quarantine', p], () => res()));
}

let ready = null;
function prepare() {
  if (ready) return ready;
  ready = (async () => {
    const src = path.join(bundledDir(), exe('yt-dlp'));
    const dir = userBin();
    const dst = path.join(dir, exe('yt-dlp'));
    fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(dst) && fs.existsSync(src)) {
      fs.copyFileSync(src, dst);
      fs.chmodSync(dst, 0o755);
    }
    await Promise.all([unquarantine(dst), unquarantine(bundledDir()), unquarantine(ffmpegPath())]);
    if (!fs.existsSync(dst)) throw new Error('yt-dlp 프로그램을 찾을 수 없습니다. 앱을 다시 설치해 주세요.');
    return dst;
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

function env() {
  const extra = [userBin(), bundledDir(), path.dirname(ffmpegPath() || '')];
  return { ...process.env, PATH: extra.join(path.delimiter) + path.delimiter + (process.env.PATH || '/usr/bin:/bin') };
}

function commonArgs() {
  const args = ['--no-playlist', '--ignore-config', '--no-colors'];
  const deno = path.join(bundledDir(), exe('deno'));
  if (fs.existsSync(deno)) args.push('--js-runtimes', 'deno:' + deno);
  const ff = ffmpegPath();
  if (ff) args.push('--ffmpeg-location', ff);
  return args;
}

function run(args, onLine, track) {
  return prepare().then(bin => new Promise((resolve, reject) => {
    const child = spawn(bin, args, { env: env(), detached: process.platform !== 'win32' });
    let out = '', err = '';
    const feed = (buf, isErr) => {
      const s = buf.toString();
      if (isErr) err += s; else out += s;
      if (onLine) s.split(/\r?\n|\r/).forEach(l => l.trim() && onLine(l));
    };
    child.stdout.on('data', b => feed(b, false));
    child.stderr.on('data', b => feed(b, true));
    child.on('error', reject);
    child.on('close', code => resolve({ code, out, err, killed: child.killedByUser }));
    if (track) run.current = child;
  }));
}

function cancel() {
  const c = run.current;
  if (!c || c.exitCode !== null) return false;
  c.killedByUser = true;
  try { process.kill(-c.pid, 'SIGTERM'); } catch { try { c.kill('SIGTERM'); } catch {} }
  return true;
}

function lastError(err) {
  const lines = String(err || '').split(/\r?\n/).filter(l => /ERROR/.test(l));
  const msg = (lines.pop() || String(err || '').trim().split(/\r?\n/).pop() || '알 수 없는 오류').replace(/^ERROR:\s*/, '');
  return msg.slice(0, 500);
}

async function info(url) {
  const r = await run([...commonArgs(), '-J', url]);
  if (r.code !== 0) throw new Error(lastError(r.err));
  const j = JSON.parse(r.out);
  const heights = [...new Set((j.formats || []).map(f => f.height).filter(h => h && h >= 144))].sort((a, b) => b - a);
  return {
    title: j.title, uploader: j.uploader || j.channel || '', duration: j.duration || 0,
    thumbnail: j.thumbnail || '', heights, isLive: !!j.is_live
  };
}

// opts: { url, dir, height (0 = best), start, end (seconds or null), exact }
async function download(opts, onProgress) {
  const sort = ['vcodec:h264', opts.height ? `res:${opts.height}` : 'res', 'acodec:m4a', 'ext:mp4:m4a'];
  const args = [
    ...commonArgs(),
    '-S', sort.join(','),
    '--merge-output-format', 'mp4',
    '-P', opts.dir,
    '-o', '%(title).120B [%(id)s].%(ext)s',
    '--windows-filenames', '--no-mtime', '--no-part',
    '--newline', '--progress',
    '--progress-template', 'download:PROGRESS %(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(info.vcodec)s',
    '--print', 'after_move:SAVED %(filepath)s'
  ];
  if (opts.start != null || opts.end != null) {
    const a = opts.start != null ? opts.start : 0;
    const b = opts.end != null ? opts.end : 'inf';
    args.push('--download-sections', `*${a}-${b}`);
    if (opts.exact) args.push('--force-keyframes-at-cuts');
    args.push('-o', `%(title).110B [%(id)s] ${stamp(a)}-${b === 'inf' ? 'end' : stamp(b)}.%(ext)s`);
  }
  args.push(opts.url);

  let saved = null, part = 0, lastPct = -1;
  const r = await run(args, line => {
    let m;
    if ((m = line.match(/^PROGRESS\s*([\d.]+)%\|([^|]*)\|([^|]*)\|(.*)$/))) {
      const pct = parseFloat(m[1]);
      if (pct + 5 < lastPct) part++;
      lastPct = pct;
      const isAudio = m[4].trim() === 'none';
      onProgress({ stage: isAudio ? '소리 받는 중' : (part ? '영상 받는 중 (' + (part + 1) + ')' : '영상 받는 중'), pct, speed: m[2].trim(), eta: m[3].trim() });
    } else if ((m = line.match(/^SAVED (.+)$/))) {
      saved = m[1].trim();
    } else if (/\[Merger\]|\[VideoRemuxer\]|\[FixupM3u8\]/.test(line)) {
      onProgress({ stage: '영상과 소리 합치는 중', pct: 100 });
    } else if (/\[download\] Destination|\[youtube\]|\[info\]/.test(line) && lastPct < 0) {
      onProgress({ stage: '준비 중', pct: 0 });
    } else if (/ffmpeg command line|\[ffmpeg\]/i.test(line) && (opts.start != null || opts.end != null)) {
      onProgress({ stage: '구간 자르며 받는 중', pct: null });
    }
  }, true);
  if (r.killed) return { cancelled: true };
  if (r.code !== 0) throw new Error(lastError(r.err));
  return { file: saved };
}

// 3930 -> "1h05m30s" (safe in file names)
function stamp(s) {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
  return (h ? h + 'h' + String(m).padStart(2, '0') : String(m)) + 'm' + String(x).padStart(2, '0') + 's';
}

async function update() {
  const r = await run(['-U']);
  const text = (r.out + '\n' + r.err).trim().split(/\r?\n/).filter(Boolean).pop() || '';
  return { ok: r.code === 0, text };
}

async function version() {
  const r = await run(['--version']);
  return r.out.trim();
}

module.exports = { info, download, cancel, update, version, prepare };
