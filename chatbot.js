/* ============================================================
   MAHIM PORTFOLIO — ASK-ABOUT-ME CHATBOT WIDGET
   Self-contained: injects its own DOM + CSS on every page.
   Answers ONLY questions related to Mahim (from data.json).
   Anything unrelated gets a polite "out of scope" reply.
   ============================================================ */

(function () {
  'use strict';

  let DATA = null;
  const STORAGE_KEY = 'mahimChatHistory';

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    injectStyles();
    injectMarkup();
    bindEvents();
    try {
      const res = await fetch('data.json');
      DATA = await res.json();
    } catch (e) {
      DATA = null;
    }
    restoreHistory();
  }

  /* ---------------- STYLES ---------------- */
  function injectStyles() {
    const css = `
    #mcbToggle{
      position:fixed; right:22px; bottom:22px; z-index:9000;
      width:56px; height:56px; border-radius:50%;
      background: linear-gradient(135deg, var(--accent), var(--accent2));
      border:none; cursor:pointer; display:flex; align-items:center; justify-content:center;
      box-shadow: 0 6px 22px rgba(0,0,0,0.35), 0 0 0 1px var(--grid-line-strong);
      transition: transform .25s ease;
    }
    #mcbToggle:hover{ transform: scale(1.08); }
    #mcbToggle svg{ width:26px; height:26px; color:#0a0a0a; }
    #mcbToggle .mcb-dot{
      position:absolute; top:4px; right:4px; width:10px; height:10px; border-radius:50%;
      background:#33e08a; box-shadow:0 0 0 2px var(--bg);
    }

    #mcbPanel{
      position:fixed; right:22px; bottom:90px; z-index:9000;
      width:330px; max-width:calc(100vw - 32px); height:440px; max-height:calc(100vh - 130px);
      background: var(--bg-alt); color: var(--ink);
      border:1px solid var(--grid-line-strong); border-radius:16px;
      display:flex; flex-direction:column; overflow:hidden;
      font-family:'Plus Jakarta Sans', sans-serif;
      box-shadow: 0 20px 50px rgba(0,0,0,0.45);
      opacity:0; transform: translateY(16px) scale(.98); pointer-events:none;
      transition: opacity .22s ease, transform .22s ease;
    }
    #mcbPanel.mcb-open{ opacity:1; transform: translateY(0) scale(1); pointer-events:auto; }

    #mcbHead{
      display:flex; align-items:center; gap:10px; padding:14px 16px;
      background: var(--bg); border-bottom:1px solid var(--grid-line-strong);
    }
    #mcbHead .mcb-avatar{
      width:34px; height:34px; border-radius:50%;
      background: linear-gradient(135deg, var(--accent), var(--accent3));
      display:flex; align-items:center; justify-content:center;
      font-weight:800; font-size:14px; color:#0a0a0a; flex-shrink:0;
    }
    #mcbHead .mcb-title{ font-weight:700; font-size:13.5px; line-height:1.2; }
    #mcbHead .mcb-sub{ font-size:11px; color: var(--ink-dim); display:flex; align-items:center; gap:5px; }
    #mcbHead .mcb-sub::before{ content:''; width:6px; height:6px; border-radius:50%; background:#33e08a; display:inline-block; }
    #mcbClose{
      margin-left:auto; background:none; border:none; color: var(--ink-dim); cursor:pointer;
      width:28px; height:28px; display:flex; align-items:center; justify-content:center; border-radius:8px;
    }
    #mcbClose:hover{ color: var(--ink); background: var(--grid-line); }

    #mcbBody{
      flex:1; overflow-y:auto; padding:14px; display:flex; flex-direction:column; gap:10px;
    }
    #mcbBody::-webkit-scrollbar{ width:5px; }
    #mcbBody::-webkit-scrollbar-thumb{ background: var(--grid-line-strong); border-radius:4px; }

    .mcb-msg{ max-width:85%; font-size:13px; line-height:1.5; padding:9px 12px; border-radius:12px; white-space:pre-wrap; word-wrap:break-word; }
    .mcb-msg.bot{ background: var(--bg); border:1px solid var(--grid-line-strong); align-self:flex-start; border-bottom-left-radius:3px; }
    .mcb-msg.user{ background: linear-gradient(100deg, var(--accent), var(--accent2)); color:#0a0a0a; align-self:flex-end; border-bottom-right-radius:3px; font-weight:500; }
    .mcb-msg.bot a{ color: var(--accent3); }

    .mcb-suggest-row{ display:flex; flex-wrap:wrap; gap:6px; padding:0 14px 10px; }
    .mcb-chip{
      font-size:11px; padding:6px 10px; border-radius:20px; border:1px solid var(--grid-line-strong);
      background: var(--bg); color: var(--ink-dim); cursor:pointer; white-space:nowrap;
    }
    .mcb-chip:hover{ color: var(--accent); border-color: var(--accent); }

    #mcbInputRow{
      display:flex; gap:8px; padding:12px; border-top:1px solid var(--grid-line-strong); background: var(--bg);
    }
    #mcbInput{
      flex:1; background: var(--bg-alt); border:1px solid var(--grid-line-strong); border-radius:10px;
      padding:9px 12px; color: var(--ink); font-size:13px; font-family:inherit; outline:none;
    }
    #mcbInput:focus{ border-color: var(--accent); }
    #mcbSend{
      width:36px; height:36px; border-radius:10px; border:none; cursor:pointer; flex-shrink:0;
      background: linear-gradient(135deg, var(--accent), var(--accent2)); color:#0a0a0a;
      display:flex; align-items:center; justify-content:center;
    }
    #mcbSend svg{ width:16px; height:16px; }

    @media (max-width:480px){
      #mcbPanel{ right:12px; left:12px; width:auto; bottom:84px; }
      #mcbToggle{ right:16px; bottom:16px; }
    }
    `;
    const style = document.createElement('style');
    style.id = 'mcb-styles';
    style.textContent = css;
    document.head.appendChild(style);
  }

  /* ---------------- MARKUP ---------------- */
  function injectMarkup() {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <button id="mcbToggle" aria-label="Chat about Mahim">
        <span class="mcb-dot"></span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
        </svg>
      </button>

      <div id="mcbPanel" aria-hidden="true">
        <div id="mcbHead">
          <div class="mcb-avatar">M</div>
          <div>
            <div class="mcb-title">Ask about Mahim</div>
            <div class="mcb-sub">Online</div>
          </div>
          <button id="mcbClose" aria-label="Close chat">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div id="mcbBody"></div>
        <div class="mcb-suggest-row" id="mcbSuggestRow"></div>
        <div id="mcbInputRow">
          <input id="mcbInput" type="text" placeholder="Ask about skills, projects, contact..." autocomplete="off">
          <button id="mcbSend" aria-label="Send">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/></svg>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
  }

  /* ---------------- EVENTS ---------------- */
  function bindEvents() {
    const toggle = document.getElementById('mcbToggle');
    const panel = document.getElementById('mcbPanel');
    const closeBtn = document.getElementById('mcbClose');
    const input = document.getElementById('mcbInput');
    const sendBtn = document.getElementById('mcbSend');

    toggle.addEventListener('click', () => {
      const isOpen = panel.classList.toggle('mcb-open');
      panel.setAttribute('aria-hidden', String(!isOpen));
      if (isOpen && !document.getElementById('mcbBody').dataset.greeted) {
        greet();
      }
      if (isOpen) input.focus();
    });

    closeBtn.addEventListener('click', () => {
      panel.classList.remove('mcb-open');
      panel.setAttribute('aria-hidden', 'true');
    });

    sendBtn.addEventListener('click', handleSend);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleSend();
    });

    function handleSend() {
      const val = input.value.trim();
      if (!val) return;
      addMessage(val, 'user');
      input.value = '';
      setTimeout(() => {
        const reply = answer(val);
        addMessage(reply, 'bot');
      }, 300);
    }
  }

  function greet() {
    document.getElementById('mcbBody').dataset.greeted = '1';
    const name = (DATA && DATA.meta && DATA.meta.name) ? DATA.meta.name.replace('.', '') : 'Mahim';
    addMessage(`Hi! I'm ${name}'s portfolio assistant. Ask me about his skills, projects, education, certificates, or how to get in touch.`, 'bot');
    renderSuggestions(['Skills', 'Projects', 'Education', 'Contact']);
  }

  function renderSuggestions(list) {
    const row = document.getElementById('mcbSuggestRow');
    row.innerHTML = '';
    list.forEach((label) => {
      const chip = document.createElement('button');
      chip.className = 'mcb-chip';
      chip.textContent = label;
      chip.addEventListener('click', () => {
        addMessage(label, 'user');
        setTimeout(() => addMessage(answer(label), 'bot'), 250);
      });
      row.appendChild(chip);
    });
  }

  function addMessage(text, who) {
    const body = document.getElementById('mcbBody');
    const div = document.createElement('div');
    div.className = 'mcb-msg ' + who;
    div.innerHTML = linkify(text);
    body.appendChild(div);
    body.scrollTop = body.scrollHeight;
    saveHistory(text, who);
  }

  function linkify(text) {
    return text.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  }

  function saveHistory(text, who) {
    try {
      const hist = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]');
      hist.push({ text, who });
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(hist.slice(-30)));
    } catch (e) { /* ignore */ }
  }

  function restoreHistory() {
    try {
      const hist = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]');
      if (hist.length) {
        document.getElementById('mcbBody').dataset.greeted = '1';
        hist.forEach(m => addMessage(m.text, m.who));
      }
    } catch (e) { /* ignore */ }
  }

  /* ============================================================
     ANSWER ENGINE — keyword matched against data.json content.
     Anything not matching a known Mahim-related topic returns a
     polite out-of-scope message instead of a made-up answer.
     ============================================================ */
  function answer(raw) {
    if (!DATA) return "I'm still loading Mahim's info — please try again in a second.";
    const q = raw.toLowerCase();

    const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const has = (...words) => words.some(w => new RegExp('\\b' + escapeRe(w) + '\\b', 'i').test(q));

    // Greetings / smalltalk
    if (has('hi', 'hello', 'hey', 'kemon acho', 'assalamu')) {
      return `Hello! Ask me anything about Mahim — his skills, projects, education, or how to reach him.`;
    }
    if (has('thank', 'dhonnobad', 'thanks')) {
      return `You're welcome! Anything else you'd like to know about Mahim?`;
    }
    if (has('bye', 'bye bye', 'ok bye')) {
      return `Take care! Feel free to reopen this chat anytime you have a question about Mahim.`;
    }

    // Who / about
    if (has('who are you', 'who is mahim', 'about him', 'tumi ke', 'ke tumi', 'introduce', 'who is he', 'tell me about')) {
      const a = DATA.about || {};
      return `${a.heading || 'Mahim is a Software Engineering student.'}\n\n${(a.paragraphs || [])[0] || ''}`;
    }

    // Education
    if (has('education', 'university', 'degree', 'gpa', 'cgpa', 'study', 'shikkha', 'varsity', 'college', 'school', 'daffodil', 'diu', 'hsc', 'ssc')) {
      const edu = DATA.education || [];
      const uni = edu.find(e => e.level === 'B.Sc');
      const lines = edu.map(e => `• ${e.level}${e.institution ? ' — ' + e.institution : ''}${e.session ? ' (' + e.session + ')' : ''}`);
      const cgpa = DATA.meta && DATA.meta.stats ? (DATA.meta.stats.find(s => s.label.toLowerCase().includes('cgpa')) || {}).num : null;
      return `Mahim's education:\n${lines.join('\n')}${cgpa ? `\n\nCurrent semester CGPA: ${cgpa}` : ''}`;
    }

    // Skills / tech
    if (has('skill', 'technology', 'tech stack', 'programming language', 'tools', 'framework', 'ki jane', 'kaj kore')) {
      const cats = DATA.skillCategories || [];
      const lines = cats.map(c => `• ${c.title}: ${c.items.map(i => i.name).join(', ')}`);
      return `Here's Mahim's skill matrix:\n${lines.join('\n')}`;
    }

    // Projects
    if (has('project', 'work', 'built', 'portfolio work', 'recyclehub')) {
      const projs = DATA.projects || [];
      const lines = projs.map(p => `• ${p.title}: ${p.description}${p.live ? ' — ' + p.live : ''}`);
      return `Here are Mahim's projects:\n${lines.join('\n')}`;
    }

    // Certificates
    if (has('certificate', 'certification', 'course')) {
      const certs = DATA.certificates || [];
      const top = certs.slice(0, 6).map(c => `• ${c.title} (${c.issuer})`);
      return `Mahim has ${certs.length}+ certificates, including:\n${top.join('\n')}${certs.length > 6 ? '\n...and more on the Certificates page.' : ''}`;
    }

    // Contact
    if (has('contact', 'email', 'phone', 'number', 'reach', 'whatsapp', 'hire', 'collaborate', 'available')) {
      const c = DATA.contact || {};
      const info = (c.info || []).map(i => `• ${i.label}: ${i.value}`).join('\n');
      return `You can reach Mahim here:\n${info}`;
    }

    // Social / GitHub / LinkedIn
    if (has('github', 'linkedin', 'social', 'facebook', 'twitter')) {
      const social = (DATA.contact && DATA.contact.social) || [];
      const lines = social.map(s => `• ${s.label}: ${s.href}`);
      return `Find Mahim online:\n${lines.join('\n')}`;
    }

    // Languages (spoken)
    if (has('language he speak', 'spoken language', 'bhasha', 'mother tongue', 'speak english', 'speak bangla')) {
      const langs = DATA.languages || [];
      return `Mahim speaks:\n${langs.map(l => `• ${l.name} (${l.level})`).join('\n')}`;
    }

    // Values
    if (has('value', 'principle', 'believe in', 'work ethic')) {
      const vals = DATA.values || [];
      return `Mahim's core values:\n${vals.map(v => `• ${v.title}: ${v.description}`).join('\n')}`;
    }

    // Services
    if (has('service', 'offer', 'freelance', 'hire for')) {
      const svcs = DATA.services || [];
      return `Mahim offers:\n${svcs.map(s => `• ${s.title}: ${s.description}`).join('\n')}`;
    }

    // Location
    if (has('location', 'where does he live', 'kothay thake', 'from where', 'based in')) {
      return `Mahim is based in Dhaka, Bangladesh.`;
    }

    // Out of scope — anything not related to Mahim
    return `I can only help with questions about Mahim — his skills, projects, education, certificates, or contact info. Could you ask something along those lines?`;
  }
})();