// Change these numbers to change the daily limits
const LIMITS = { chat: 50, image: 2 };
const SYSTEM = "You are Hexa AI, a friendly, helpful AI chatbot. Keep replies clear, fairly short, and suitable for all ages. Use plain text without Markdown.";

const $ = (id) => document.getElementById(id);
const log = $('log'), input = $('input'), sendBtn = $('send');
const memory = {};
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? memory[key] ?? fallback; }
    catch { return memory[key] ?? fallback; }
  },
  set(key, value) {
    memory[key] = value;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }
};
let history = store.get('hexa-chat', []);
let mode = 'chat', busy = false;

function usage() {
  const day = new Date().toDateString();
  const u = store.get('hexa-usage', null);
  return u && u.day === day ? u : { day, chat: 0, image: 0 };
}
const left = (kind) => Math.max(0, LIMITS[kind] - usage()[kind]);

function resetIn() {
  const now = new Date(), midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const mins = Math.ceil((midnight - now) / 60000);
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function render() {
  $('chatLeft').textContent = `${left('chat')} chats left today`;
  $('imageLeft').textContent = `${left('image')} images left`;
  document.querySelectorAll('.hex').forEach((h, i) => h.classList.toggle('full', i < left('image')));
  document.querySelectorAll('[data-mode]').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.mode === mode);
    b.disabled = busy;
  });
  const out = left(mode) === 0;
  sendBtn.disabled = busy || out;
  $('clear').disabled = busy;
  input.placeholder = mode === 'chat' ? 'Say something to Hexa' : 'Describe the picture you want';
  $('hint').textContent = out
    ? `You've used today's ${mode === 'chat' ? 'chats' : 'images'}. More unlock in ${resetIn()}.`
    : '';
}

function add(role, text) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  div.textContent = text;
  log.append(div);
  log.scrollTop = log.scrollHeight;
  return div;
}

function showHistory() {
  log.textContent = '';
  add('ai', "Hi, I'm Hexa AI. Ask me anything, or tap Create image to make a picture.");
  history.forEach((m) => add(m.role === 'user' ? 'user' : 'ai', m.content));
}

// Stops a slow or stuck request from freezing the app
function withTimeout(promise, ms) {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

function explain(err) {
  let s = '';
  try { s = `${err?.message || ''} ${JSON.stringify(err)}`.toLowerCase(); } catch {}
  if (!window.puter) return "The AI service didn't load. Turn off your ad blocker for this page, then reload.";
  if (/insufficient|funds|usage|quota|limit/.test(s)) return 'Your free Puter allowance is used up for now. Try again later.';
  if (/timeout/.test(s)) return 'That took too long. Your message is back in the box, so press Send to try again.';
  if (/auth|sign|cancel|closed|popup/.test(s)) return "Sign-in didn't finish. Press Send again and complete the Puter window (allow pop-ups if you don't see it).";
  return "Something went wrong, so your daily limit wasn't touched. Press Send to try again.";
}

async function send() {
  const text = input.value.trim(), kind = mode;
  if (!text || busy || left(kind) === 0) return;
  busy = true;
  render();
  log.querySelectorAll('.error').forEach((e) => e.remove());
  const mine = add('user', text);
  input.value = '';
  const answer = add('ai', kind === 'chat' ? 'Thinking…' : 'Drawing your picture. This can take a minute…');
  try {
    if (!window.puter) throw new Error('not loaded');
    // Must run right after the tap so the browser allows the sign-in window
    if (!puter.auth.isSignedIn()) {
      await withTimeout(puter.auth.signIn({ attempt_temp_user_creation: true }), 180000);
    }
    if (kind === 'chat') {
      const messages = [{ role: 'system', content: SYSTEM }, ...history.slice(-12), { role: 'user', content: text }];
      const res = await withTimeout(puter.ai.chat(messages), 60000);
      let reply = res?.message?.content;
      if (Array.isArray(reply)) reply = reply.map((p) => p.text || '').join('');
      if (!reply) throw new Error('empty reply');
      answer.textContent = reply;
      history = [...history, { role: 'user', content: text }, { role: 'assistant', content: reply }].slice(-40);
      store.set('hexa-chat', history);
    } else {
      const img = await withTimeout(puter.ai.txt2img(`${text}, family friendly`), 120000);
      if (!img?.src) throw new Error('empty image');
      img.alt = text;
      img.onload = () => { log.scrollTop = log.scrollHeight; };
      const link = document.createElement('a');
      link.href = img.src;
      link.download = 'hexa-ai.png';
      link.target = '_blank';
      link.textContent = 'Save image';
      answer.textContent = '';
      answer.append(img, link);
    }
    // Only successful replies count toward the limit
    const u = usage();
    u[kind] += 1;
    store.set('hexa-usage', u);
  } catch (err) {
    console.error(err);
    mine.remove();
    input.value = text;
    answer.className = 'msg error';
    answer.textContent = explain(err);
  }
  busy = false;
  render();
  log.scrollTop = log.scrollHeight;
}

$('form').addEventListener('submit', (e) => { e.preventDefault(); send(); });
input.addEventListener('keydown', (e) => {
  // Enter sends on computers; on phones it adds a new line
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) {
    e.preventDefault();
    send();
  }
});
document.querySelectorAll('[data-mode]').forEach((b) =>
  b.addEventListener('click', () => { mode = b.dataset.mode; render(); }));
$('clear').addEventListener('click', () => {
  if (!confirm('Clear this chat? Unsaved images will be removed too.')) return;
  history = [];
  store.set('hexa-chat', history);
  showHistory();
});

showHistory();
render();
setInterval(render, 30000); // refreshes the limits after midnight
