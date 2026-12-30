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
function showList(list) {
  $('list').replaceChildren(...list.sort((a, b) => b.at - a.at).map(m => {
    const li = document.createElement('li'), n = document.createElement('span'), s = document.createElement('span'), t = document.createElement('small');
    n.textContent = m.name; s.textContent = LABEL[m.state] + ' '; s.className = m.state;
    t.textContent = fmt(m.at); s.append(t); li.append(n, s); return li;
  }));
}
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
  fs.onSnapshot(col, { includeMetadataChanges: true }, s => {
    $('net').textContent = s.metadata.fromCache || s.metadata.hasPendingWrites ? '동기화 대기 중 (최신이 아닐 수 있음)' : '실시간 공유 중';
    showList(s.docs.map(d => d.data()));
  }, () => $('net').textContent = '공유 오류: 설정을 확인하세요');
}
const ready = connect().catch(() => $('net').textContent = '연결 실패: 인터넷과 설정을 확인하세요');
ready.then(() => { if (get('granted')) check(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
