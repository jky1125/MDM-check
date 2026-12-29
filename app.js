import { firebaseConfig } from './config.js';
const V = 'https://www.gstatic.com/firebasejs/13.5.1/';
const $ = id => document.getElementById(id);
const LABEL = { locked: '🔒 잠김', suspect: '⚠️ 잠김 추정', open: '🔓 해제' };
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const code = get('team') || Array.from(crypto.getRandomValues(new Uint8Array(20)),
  b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
set('team', code);
let mine = null, publish = async () => {}, busy = false;

const fmt = t => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
let members = [], rows = [];
let roster = (get('roster') || '').split('\n').filter(Boolean);
const clean = text => [...new Set(text.split('\n').map(n => n.trim().slice(0, 20)).filter(Boolean))].slice(0, 200);

function table() {
  const today = new Date().toDateString();
  const latest = new Map();
  [...members].sort((a, b) => a.at - b.at).forEach(m => latest.set(m.name, m));
  const extra = [...latest.keys()].filter(n => !roster.includes(n));
  rows = [...roster, ...extra].map((name, i) => {
    const m = latest.get(name), done = !!m && new Date(m.at).toDateString() === today;
    return [i + 1, roster.includes(name) ? name : `${name} (명단 외)`, done ? '✅' : '❌',
      done ? LABEL[m.state] : '-', done ? new Date(m.at).toTimeString().slice(0, 5) : '-'];
  });
  $('rows').replaceChildren(...rows.map(r => {
    const tr = document.createElement('tr');
    if (r[2] === '❌') tr.className = 'no';
    r.forEach(v => { const td = document.createElement('td'); td.textContent = v; tr.append(td); });
    return tr;
  }));
  const done = rows.slice(0, roster.length).filter(r => r[2] === '✅').length;
  $('sum').textContent = roster.length ? `오늘 확인 ${done} / ${roster.length}명 · 미확인 ${roster.length - done}명` : '아래 "인원 명단 편집"에 명단을 넣어주세요';
}
function showList(list) { members = list; table(); }
function showRoster(names) {
  roster = names; set('roster', names.join('\n'));
  if (document.activeElement !== $('roster')) $('roster').value = names.join('\n');
  table();
}
let saveRoster = async names => showRoster(names);
function show() {
  $('me').textContent = mine ? LABEL[mine.state] : '확인 전';
  $('me').className = mine?.state || '';
}
async function report(state) {
  const name = $('name').value.trim();
  mine = { name, state, at: Date.now() };
  show();
  if (!name) { $('net').textContent = '이름을 입력하면 팀에 공유됩니다'; return; }
  try { await ready; await publish(mine); } catch (e) { console.error(e); $('net').textContent = '공유 실패: 연결과 설정을 확인하세요'; }
}

async function check() {
  if (busy) return;
  busy = true; $('me').textContent = '확인 중…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach(t => t.stop());
    set('granted', '1');
    await report('open');
  } catch (e) {
    console.warn(e.name);
    // 권한 거부나 다른 앱의 카메라 사용도 실패로 보이므로 '추정'으로 표시
    await report('suspect');
  }
  busy = false;
}

$('check').onclick = check;
showRoster(roster);
$('saveRoster').onclick = async () => {
  const names = clean($('roster').value);
  if (!confirm(`명단 ${names.length}명으로 저장할까요? 팀 전체에 적용됩니다.`)) return;
  await ready;
  try { await saveRoster(names); alert('저장했습니다'); } catch { alert('저장 실패: 연결과 설정을 확인하세요'); }
};
$('csv').onclick = async () => {
  const text = [['No', '이름', '확인', '상태', '시간'], ...rows].map(r => r.join('\t')).join('\n');
  try { await navigator.clipboard.writeText(text); alert('복사했습니다. 엑셀에 붙여넣으세요'); } catch { alert('복사할 수 없습니다'); }
};
// 날짜가 바뀌면 표 갱신
setInterval(table, 60000);
document.querySelectorAll('[data-set]').forEach(b => b.onclick = () => report(b.dataset.set));
$('name').value = get('name') || '';
$('name').onchange = () => { set('name', $('name').value.trim()); if (mine) report(mine.state); };
$('code').textContent = code;
$('copy').onclick = async () => {
  try { navigator.share ? await navigator.share({ text: code }) : await navigator.clipboard.writeText(code); } catch {}
};
$('joinBtn').onclick = () => {
  const v = $('join').value.trim().toLowerCase();
  if (!/^[a-z0-9]{20}$/.test(v)) return alert('팀 코드는 20자리입니다.');
  set('team', v); location.reload();
};
// 앱을 다시 열 때 자동 확인 (한 번 카메라를 허용한 뒤부터)
document.addEventListener('visibilitychange', () => { if (!document.hidden && get('granted')) check(); });

async function connect() {
  if (!firebaseConfig) {
    $('net').textContent = '미설정: 지금은 내 폰에서만 보입니다';
    publish = async m => showList([m]);
    return;
  }
  const [{ initializeApp }, auth, fs] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`${V}firebase-${n}.js`)));
  const app = initializeApp(firebaseConfig);
  const { user } = await auth.signInAnonymously(auth.getAuth(app));
  const col = fs.collection(fs.getFirestore(app), 'teams', code, 'members');
  publish = m => fs.setDoc(fs.doc(col, user.uid), m);
  const ref = fs.doc(fs.getFirestore(app), 'teams', code, 'config', 'roster');
  saveRoster = async names => { await fs.setDoc(ref, { names }); };
  fs.onSnapshot(ref, d => { if (d.exists()) showRoster(d.data().names); },
    () => $('net').textContent = '명단 불러오기 실패: 규칙을 확인하세요');
  fs.onSnapshot(col, { includeMetadataChanges: true }, s => {
    $('net').textContent = s.metadata.fromCache || s.metadata.hasPendingWrites ? '동기화 대기 중 (최신이 아닐 수 있음)' : '실시간 공유 중';
    showList(s.docs.map(d => d.data()));
  }, () => $('net').textContent = '공유 오류: 설정을 확인하세요');
}
const ready = connect().catch(() => $('net').textContent = '연결 실패: 인터넷과 설정을 확인하세요');
ready.then(() => { if (get('granted')) check(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
