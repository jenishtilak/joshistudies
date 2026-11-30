'use strict';

/* Tamil Voice Tutor. One page, three steps: pick a lesson, answer by voice, tell a parent. */

var COPY = {
  en: {
    pick: 'Pick a lesson',
    start: 'Start lesson',
    quiz: 'Voice Quiz Game',
    quizMin: '2 min',
    tutor: 'Tutor session',
    hold: 'Hold to answer',
    listening: 'Listening…',
    type: 'Type instead',
    typeLabel: 'Type your answer',
    check: 'Check',
    hint: 'Hint',
    retry: 'Try again',
    next: 'Next',
    recap: 'Recap',
    send: 'Send to parent',
    revise: 'Revise',
    home: 'Home',
    soon: 'Soon',
    today: "Today's best",
    streak: 'Streak',
    score: 'Score',
    time: 'Time',
    playAgain: 'Play again',
    timesUp: "Time's up",
    newHigh: 'New high score!',
    heard: 'You said',
    allClear: 'All points clear',
    back: 'Back',
    classes: 'Choose a class',
    subjects: 'Choose a subject',
    lessons: 'Choose a lesson',
    voiceMissing: 'No Tamil voice on this device. The words stay on screen.',
    loading: 'Getting the lesson ready…',
    loadFail: 'The lessons did not load. Refresh and try again.',
    hintCap: 'Hint used · maximum 2 stars',
    readSummary: 'Read the summary',
    endGame: 'End game',
    last: 'Last',
    point: 'point',
    andMore: 'and {n} more',
    correctBang: 'Correct!',
    answerIs: 'Answer',
    bestStreak: 'Best streak',
    checking: 'Checking…',
    play: 'Play the summary'
  },
  ta: {
    pick: 'ஒரு பாடத்தைத் தேர்ந்தெடு',
    start: 'பாடத்தைத் தொடங்கு',
    quiz: 'குரல் வினாடி வினா',
    quizMin: '2 நிமிடம்',
    tutor: 'ஆசிரியர் நேரம்',
    hold: 'பதில் சொல்ல அழுத்திப் பிடி',
    listening: 'கேட்கிறேன்…',
    type: 'தட்டச்சு செய்',
    typeLabel: 'பதிலை இங்கே எழுது',
    check: 'சரிபார்',
    hint: 'குறிப்பு',
    retry: 'மீண்டும் முயற்சி',
    next: 'அடுத்து',
    recap: 'சுருக்கம்',
    send: 'பெற்றோருக்கு அனுப்பு',
    revise: 'திருத்து',
    home: 'முகப்பு',
    soon: 'விரைவில்',
    today: 'இன்றைய அதிகபட்சம்',
    streak: 'தொடர்ச்சி',
    score: 'மதிப்பெண்',
    time: 'நேரம்',
    playAgain: 'மீண்டும் விளையாடு',
    timesUp: 'நேரம் முடிந்தது',
    newHigh: 'புதிய சாதனை!',
    heard: 'நீ சொன்னது',
    allClear: 'எல்லாம் தெளிவு',
    back: 'பின்செல்',
    classes: 'வகுப்பைத் தேர்ந்தெடு',
    subjects: 'பாடத்தைத் தேர்ந்தெடு',
    lessons: 'பகுதியைத் தேர்ந்தெடு',
    voiceMissing: 'இந்தக் கருவியில் தமிழ் குரல் இல்லை. எழுத்து திரையில் இருக்கும்.',
    loading: 'பாடம் தயாராகிறது…',
    loadFail: 'பாடங்கள் ஏறவில்லை. மீண்டும் திறந்து பாருங்கள்.',
    hintCap: 'குறிப்பு பார்த்தாய் · அதிகபட்சம் 2 நட்சத்திரம்',
    readSummary: 'சுருக்கத்தைப் படி',
    endGame: 'நிறுத்து',
    last: 'கடைசி',
    point: 'புள்ளி',
    andMore: 'மேலும் {n}',
    correctBang: 'சரி!',
    answerIs: 'பதில்',
    bestStreak: 'பெரிய தொடர்ச்சி',
    checking: 'சரிபார்க்கிறேன்…',
    play: 'சுருக்கத்தைக் கேள்'
  }
};

var state = {
  lang: 'ta',
  view: 'home',
  content: null,
  loadError: '',
  ai: false,
  classId: 'c9',
  subjectId: 'ss',
  lessonId: 'c9-ss-l1',
  sheet: null,
  progress: null,
  tutor: null,
  quiz: null,
  recap: null,
  holding: false,
  rec: null,
  listenTimer: null,
  listenDone: true,
  listenError: '',
  listenTimedOut: false,
  finals: [],
  interimOnly: '',
  alternatives: [],
  restarts: 0,
  busy: false,
  audioCtx: null
};

function ui(key) {
  var pack = COPY[state.lang] || COPY.ta;
  return pack[key] || COPY.en[key] || key;
}

function t(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  if (state.lang === 'en') return obj.en || obj.ta || '';
  return obj.ta || obj.en || '';
}

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmt(total) {
  total = Math.max(0, total | 0);
  var m = Math.floor(total / 60);
  var s = total % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}

function todayKey() {
  var d = new Date();
  var z = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
}

function estimateSeconds(text) {
  var words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(16, Math.min(26, Math.round(words / 2.05)));
}

function shuffle(list) {
  var arr = list.slice();
  var i, j, tmp;
  for (i = arr.length - 1; i > 0; i--) {
    j = Math.floor(Math.random() * (i + 1));
    tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function icon(name) {
  var common = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  var paths = {
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19.2A2.5 2.5 0 0 1 6.5 17H20"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 2.6 15.3 0 18M12 3c-2.6 2.7-2.6 15.3 0 18"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M8 21h8"/>',
    speaker: '<path d="M4 10h3l4-3v10l-4-3H4z"/><path d="M16 9a4 4 0 0 1 0 6"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M8.2 14a5 5 0 1 1 7.6 0c-.7.7-1.3 1.3-1.3 2.2h-5c0-.9-.6-1.5-1.3-2.2z"/>',
    spark: '<path d="M12 2.5l1.1 5.6L18.5 9l-5.4 1.2L12 15.5l-1.1-5.3L5.5 9l5.4-.9z"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    beaker: '<path d="M9 3h6M10 3v6L5.5 18A3 3 0 0 0 8 22h8a3 3 0 0 0 2.5-4L14 9V3"/><path d="M8 14h8"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2L19 19M19 5l-1.8 1.8M6.8 17.2L5 19"/>',
    flame: '<path d="M12 3s4 4.2 4 8a4 4 0 0 1-8 0c0-1.2.6-2 1.2-2.2.2 1.8 1.6 2.2 1.8.6.6-2.2.8-4.2 1-6.4z"/>',
    play: '<path d="M8 5l12 7-12 7z" fill="currentColor" stroke="none"/>'
  };
  if (name === 'star') {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.7l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.2 6.8 18.7l1-5.8L3.6 8.8l5.8-.8z"/></svg>';
  }
  if (name === 'book') {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M4 3.2h15.2A1.2 1.2 0 0 1 20.4 4.4v15.2a1.2 1.2 0 0 1-1.2 1.2H7.4A3.4 3.4 0 0 1 4 17.4V3.2zm3.2 2.1v10.6c.6-.3 1.3-.5 2-.5h8.6V5.3H7.2z"/></svg>';
  }
  if (name === 'flag') {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 2h2.2v20H6z"/><path fill="currentColor" d="M8.2 3.2H19l-2.4 3.6L19 10.4H8.2z"/></svg>';
  }
  if (name === 'spark') {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.2l1.7 6.3 6.5 1.5-5.3 3.8 1.9 6.4L12 15.6 7.2 19.2l1.9-6.4L3.8 9l6.5-1.5z"/></svg>';
  }
  if (name === 'check') {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#22C55E"/><path d="M7.5 12.4l3 3 6-6.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  if (name === 'wa') {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3.2a8.2 8.2 0 0 0-7.1 12.3L4 20.2l4.8-.9A8.2 8.2 0 1 0 12 3.2zm4.7 11.5c-.2.6-1.1 1-1.5 1.1-.4 0-1-.2-3.3-1.2-2.8-1.2-4.6-4.2-4.7-4.4-.1-.2-1-1.3-1-2.5s.6-1.8.9-2c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5.2.6.8 2 .8 2.1.1.2 0 .4-.1.5l-.4.5c-.1.2-.3.3-.1.6.2.3.7 1.2 1.6 1.9 1.1.9 2 1.1 2.3 1.3.3.1.4.1.6-.1l.7-.8c.2-.2.3-.2.6-.1l1.8.8c.2.1.4.2.4.4.1.2.1.9-.1 1.7z"/></svg>';
  }
  return '<svg ' + common + '>' + (paths[name] || '') + '</svg>';
}

function starsHtml(count, max) {
  var total = max || 3;
  var html = '';
  var i;
  for (i = 1; i <= total; i++) {
    html += '<span class="star' + (i <= count ? ' on' : '') + '">' + icon('star') + '</span>';
  }
  return '<span class="stars" role="img" aria-label="' + count + ' of ' + total + ' stars">' + html + '</span>';
}

function persist(mutator) {
  var data = state.progress || TVTStore.blank();
  mutator(data);
  state.progress = data;
  TVTStore.save(data);
}

function classesSorted() {
  return state.content.classes.slice().sort(function (a, b) { return a.level - b.level; });
}

function locateLesson(id) {
  var c, s, l;
  for (c = 0; c < state.content.classes.length; c++) {
    var subjects = state.content.classes[c].subjects || [];
    for (s = 0; s < subjects.length; s++) {
      var lessons = subjects[s].lessons || [];
      for (l = 0; l < lessons.length; l++) {
        if (lessons[l].id === id) {
          return { cls: state.content.classes[c], sub: subjects[s], lesson: lessons[l] };
        }
      }
    }
  }
  return null;
}

function ensureSelection() {
  var classes = state.content.classes.filter(function (cls) { return cls.subjects && cls.subjects.length; });
  var cls = null;
  var i;
  for (i = 0; i < state.content.classes.length; i++) {
    if (state.content.classes[i].id === state.classId && state.content.classes[i].subjects.length) {
      cls = state.content.classes[i];
    }
  }
  if (!cls) cls = classes.filter(function (item) { return item.id === 'c9'; })[0] || classes[0];
  state.classId = cls.id;
  var sub = null;
  for (i = 0; i < cls.subjects.length; i++) {
    if (cls.subjects[i].id === state.subjectId) sub = cls.subjects[i];
  }
  if (!sub) sub = cls.subjects[0];
  state.subjectId = sub.id;
  var lesson = null;
  for (i = 0; i < sub.lessons.length; i++) {
    if (sub.lessons[i].id === state.lessonId) lesson = sub.lessons[i];
  }
  if (!lesson) lesson = sub.lessons[0];
  state.lessonId = lesson.id;
}

function currentBundle() {
  return locateLesson(state.lessonId);
}

function activeQuestion() {
  if (state.view === 'quiz' && state.quiz) return state.quiz.queue[state.quiz.cursor];
  if ((state.view === 'tutor' || state.view === 'recap') && state.tutor) {
    var loc = locateLesson(state.tutor.lessonId);
    if (!loc) return null;
    return loc.lesson.questions[state.tutor.index] || null;
  }
  return null;
}

function liveSession() {
  if (state.view === 'quiz') return state.quiz;
  if (state.view === 'tutor') return state.tutor;
  return null;
}

function dailyBest() {
  var book = state.progress && state.progress.quizDaily;
  if (!book) return 0;
  return book[todayKey()] || 0;
}

function footer() {
  var text = state.ai ? 'AI grading is on' : 'AI key not set – using offline grading';
  return '<p class="fine" id="ai-note">' + text + '</p>';
}

function beep(ok) {
  try {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!state.audioCtx) state.audioCtx = new Ctx();
    var ctx = state.audioCtx;
    if (ctx.state === 'suspended') ctx.resume();
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = ok ? 880 : 196;
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch (err) { /* a missing beep should not stop the lesson */ }
}

function speakQuestion(question, opts) {
  if (!question) return;
  var lang = state.lang === 'en' ? 'en' : 'ta';
  TVTSpeech.speak(question.prompt[lang], lang, opts || { rate: 0.92 }).then(function (info) {
    if (lang === 'ta' && info && info.fallback) {
      var warn = document.getElementById('voice-warn');
      if (warn) {
        warn.hidden = false;
        warn.textContent = ui('voiceMissing');
      }
    }
  });
}

function updateVoiceWarning() {
  var warn = document.getElementById('voice-warn');
  if (!warn) return;
  if (state.lang !== 'ta' || !window.speechSynthesis) {
    if (!window.speechSynthesis && (state.view === 'tutor' || state.view === 'quiz')) {
      warn.hidden = false;
      warn.textContent = ui('voiceMissing');
    } else {
      warn.hidden = true;
    }
    return;
  }
  var voices = [];
  try { voices = window.speechSynthesis.getVoices() || []; } catch (err) { voices = []; }
  if (!voices.length) {
    warn.hidden = true;
    return;
  }
  var missing = !TVTSpeech.hasTamilVoice();
  warn.hidden = !missing;
  if (missing) warn.textContent = ui('voiceMissing');
}

function stopListening() {
  state.holding = false;
  if (state.listenTimer) clearTimeout(state.listenTimer);
  state.listenTimer = null;
  var rec = state.rec;
  state.rec = null;
  state.listenDone = true;
  if (rec) {
    rec.onend = null;
    rec.onresult = null;
    rec.onerror = null;
    try { rec.stop(); } catch (err) { /* already stopped */ }
  }
}

function setListeningUI(on, text) {
  var mic = document.getElementById('mic-btn');
  var label = document.getElementById('hold-label');
  var bubble = document.getElementById('interim');
  if (mic) {
    mic.classList.toggle('is-hot', on);
    mic.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  if (label) label.textContent = on ? ui('listening') : ui('hold');
  if (bubble) {
    bubble.hidden = !text;
    bubble.textContent = text || '';
  }
}

function heardText() {
  return ((state.finals || []).join(' ') + ' ' + (state.interimOnly || '')).trim();
}

function showVoiceNote(key) {
  var session = liveSession();
  if (session) session.note = key;
  render();
  var prompt = TVTSpeech.prompts[key];
  if (prompt) TVTSpeech.speak(prompt.ta, 'ta');
}

function openType(key) {
  var session = liveSession();
  if (session) {
    session.showType = true;
    session.note = key || '';
  }
  render();
  var input = document.getElementById('type-input');
  if (input) input.focus();
  if (key && TVTSpeech.prompts[key]) TVTSpeech.speak(TVTSpeech.prompts[key].ta, 'ta');
}

function finishListen() {
  if (state.listenDone) return;
  state.listenDone = true;
  state.holding = false;
  if (state.listenTimer) clearTimeout(state.listenTimer);
  var rec = state.rec;
  state.rec = null;
  if (rec) {
    rec.onend = null;
    rec.onresult = null;
    rec.onerror = null;
    try { rec.stop(); } catch (err) { /* ignore */ }
  }
  var text = heardText();
  var alts = (state.alternatives || []).slice();
  var err = state.listenError || '';
  var timedOut = state.listenTimedOut;
  if (!text) {
    var why = timedOut ? 'timeout' : 'no-speech';
    if (err === 'not-allowed' || err === 'service-not-allowed') why = 'denied';
    else if (err === 'audio-capture') why = 'unsupported';
    else if (err === 'network') why = 'network';
    if (why === 'denied' || why === 'unsupported' || why === 'network') openType(why);
    else showVoiceNote(why);
    return;
  }
  submitAnswer(text, alts);
}

function startRecognizer() {
  TVTSpeech.cancel();
  if (!TVTSpeech.recognitionSupported()) {
    openType('unsupported');
    return;
  }
  stopListening();
  var Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = new Ctor();
  rec.lang = state.lang === 'en' ? 'en-IN' : 'ta-IN';
  rec.interimResults = true;
  rec.continuous = true;
  rec.maxAlternatives = 3;
  state.rec = rec;
  state.holding = true;
  state.listenDone = false;
  state.listenError = '';
  state.listenTimedOut = false;
  state.finals = [];
  state.interimOnly = '';
  state.alternatives = [];
  state.restarts = 0;
  setListeningUI(true, '');
  rec.onresult = function (event) {
    var finals = [];
    var interim = '';
    var alts = [];
    var i, j;
    for (i = 0; i < event.results.length; i++) {
      var result = event.results[i];
      for (j = 0; j < result.length; j++) alts.push(result[j].transcript);
      if (result.isFinal) finals.push(result[0].transcript);
      else interim += result[0].transcript;
    }
    state.finals = finals;
    state.interimOnly = interim;
    state.alternatives = alts;
    setListeningUI(true, (finals.join(' ') + ' ' + interim).trim());
  };
  rec.onerror = function (event) {
    var code = event && event.error ? event.error : '';
    if (code === 'aborted' || code === 'no-speech') {
      if (code === 'no-speech' && !state.listenError) state.listenError = '';
      return;
    }
    state.listenError = code;
    if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
      state.holding = false;
    }
  };
  rec.onend = function () {
    if (state.holding && state.rec === rec && state.restarts < 3 && !state.listenError) {
      state.restarts += 1;
      try { rec.start(); return; } catch (err) { /* fall through */ }
    }
    if (state.rec === rec) finishListen();
  };
  try {
    rec.start();
  } catch (err) {
    try {
      rec.continuous = false;
      rec.start();
    } catch (err2) {
      state.holding = false;
      state.rec = null;
      state.listenDone = true;
      openType('unsupported');
      return;
    }
  }
  state.listenTimer = setTimeout(function () {
    state.listenTimedOut = true;
    endHold();
  }, 15000);
}

function beginHold() {
  var session = liveSession();
  if (!session || session.checking || state.busy) return;
  if (state.view === 'quiz' && session.phase !== 'ask') return;
  if (state.view === 'tutor' && session.phase === 'feedback') {
    session.phase = 'ask';
    session.last = null;
    session.hintOpen = false;
    session.note = '';
    var block = document.getElementById('feedback-block');
    if (block) block.hidden = true;
  }
  if (state.view === 'tutor' && state.tutor.phase !== 'ask') return;
  startRecognizer();
}

function endHold() {
  if (!state.holding) return;
  state.holding = false;
  if (state.listenTimer) clearTimeout(state.listenTimer);
  var rec = state.rec;
  if (!rec) {
    finishListen();
    return;
  }
  try { rec.stop(); }
  catch (err) { finishListen(); }
}

function clampStar(value) {
  var number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(3, Math.round(number)));
}

function mergeAi(question, offline, ai) {
  var stars = Math.max(offline.stars, clampStar(ai.stars));
  var allowed = {};
  (question.keyPoints || []).forEach(function (point) { allowed[point.id] = true; });
  var matched = {};
  (offline.matchedIds || []).forEach(function (id) { matched[id] = true; });
  (ai.matchedIds || []).forEach(function (id) { if (allowed[id]) matched[id] = true; });
  var matchedIds = [];
  var missedIds = [];
  (question.keyPoints || []).forEach(function (point) {
    if (matched[point.id]) matchedIds.push(point.id);
    else missedIds.push(point.id);
  });
  var kind = offline.kind;
  if (stars >= 2) kind = 'great';
  else if (stars === 1) kind = 'partial';
  var next = {};
  var key;
  for (key in offline) if (Object.prototype.hasOwnProperty.call(offline, key)) next[key] = offline[key];
  next.stars = stars;
  next.matchedIds = matchedIds;
  next.missedIds = missedIds;
  next.kind = kind;
  next.usedAi = true;
  next.aiFallback = false;
  if (ai.feedbackTa) next.feedbackTa = ai.feedbackTa;
  return next;
}

async function gradeWithAi(question, transcript) {
  var ctrl = new AbortController();
  var timer = setTimeout(function () { ctrl.abort(); }, 8000);
  try {
    var res = await fetch('api/grade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: ctrl.signal,
      body: JSON.stringify({
        transcript: String(transcript || '').slice(0, 500),
        prompt: question.prompt,
        answer: question.answer,
        keyPoints: (question.keyPoints || []).map(function (point) {
          return { id: point.id, label: point.label, accept: (point.accept || []).slice(0, 16) };
        })
      })
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function submitAnswer(text, alts) {
  if (state.busy) return;
  var question = activeQuestion();
  var session = liveSession();
  if (!question || !session) return;
  state.busy = true;
  stopListening();
  TVTSpeech.cancel();
  try {
    var best = TVTGrade.gradeAnswer(question, text);
    best.raw = String(text || '').trim();
    (alts || []).forEach(function (alt) {
      if (!alt || alt === text) return;
      var graded = TVTGrade.gradeAnswer(question, alt);
      if (graded.stars > best.stars || (graded.stars === best.stars && graded.bestScore > best.bestScore)) {
        best = graded;
        best.raw = String(alt).trim();
      }
    });
    if (best.kind === 'empty') {
      showVoiceNote('no-speech');
      return;
    }
    if (state.ai && best.kind !== 'empty') {
      session.checking = true;
      render();
      var ai = await gradeWithAi(question, best.raw);
      session.checking = false;
      if (ai && ai.usedAi) best = mergeAi(question, best, ai);
      else best.aiFallback = true;
    }
    if (state.view === 'quiz') applyQuizAnswer(best);
    else applyTutorAnswer(best);
  } finally {
    state.busy = false;
    if (session) session.checking = false;
  }
}

function applyTutorAnswer(best) {
  var session = state.tutor;
  if (!session) return;
  if (best.kind === 'noise') {
    session.note = 'noise';
    session.phase = 'ask';
    session.last = null;
    render();
    TVTSpeech.speak(TVTSpeech.prompts.noise.ta, 'ta');
    return;
  }
  if (session.hintUsed) best.stars = Math.min(2, best.stars);
  session.last = best;
  session.phase = 'feedback';
  session.note = '';
  session.hintOpen = best.missedIds && best.missedIds.length > 0 && best.stars < 3;
  render();
  var say = best.feedbackTa || TVTSpeech.spoken(best.stars);
  if (session.hintOpen) {
    var question = activeQuestion();
    if (question && question.hint) say += ' ' + question.hint.ta;
  }
  TVTSpeech.speak(say, 'ta');
}

function applyQuizAnswer(best) {
  var quiz = state.quiz;
  if (!quiz || quiz.over) return;
  if (best.kind === 'noise') {
    quiz.note = 'noise';
    render();
    TVTSpeech.speak(TVTSpeech.prompts.noise.ta, 'ta');
    return;
  }
  quiz.answered = (quiz.answered || 0) + 1;
  quiz.last = best;
  quiz.phase = 'reveal';
  quiz.note = '';
  var good = best.stars >= 2;
  if (good) {
    quiz.score += 1;
    quiz.streak += 1;
    quiz.bestStreak = Math.max(quiz.bestStreak || 0, quiz.streak);
  } else {
    quiz.streak = 0;
  }
  beep(good);
  render();
  quiz.advanceTimer = setTimeout(function () {
    advanceQuiz();
  }, good ? 700 : 1200);
}

function advanceQuiz() {
  if (!state.quiz || state.quiz.over || state.view !== 'quiz') return;
  if (state.quiz.timeLeft <= 0) {
    endQuiz();
    return;
  }
  state.quiz.cursor += 1;
  if (state.quiz.cursor >= state.quiz.queue.length) {
    state.quiz.queue = shuffle(state.quiz.queue);
    state.quiz.cursor = 0;
  }
  state.quiz.phase = 'ask';
  state.quiz.last = null;
  state.quiz.note = '';
  render();
  if (state.view === 'quiz' && state.quiz && !state.quiz.over) {
    speakQuestion(activeQuestion(), { rate: 1.02 });
  }
}

function cleanupQuizTimers() {
  if (!state.quiz) return;
  if (state.quiz.timer) clearInterval(state.quiz.timer);
  if (state.quiz.advanceTimer) clearTimeout(state.quiz.advanceTimer);
  state.quiz.timer = null;
  state.quiz.advanceTimer = null;
}

function endQuiz() {
  if (!state.quiz || state.quiz.over) return;
  state.quiz.over = true;
  cleanupQuizTimers();
  stopListening();
  TVTSpeech.cancel();
  var score = state.quiz.score || 0;
  var prev = dailyBest();
  state.quiz.previousHigh = prev;
  state.quiz.high = Math.max(prev, score);
  state.quiz.isNew = score > prev && score > 0;
  persist(function (data) {
    if (!data.quizDaily) data.quizDaily = {};
    data.quizDaily[todayKey()] = Math.max(data.quizDaily[todayKey()] || 0, score);
  });
  state.view = 'quizend';
  render();
  TVTSpeech.speak('நேரம் முடிந்தது. நீ ' + score + ' புள்ளிகள் எடுத்தாய்.', 'ta');
}

function quitQuiz() {
  if (state.quiz && (state.quiz.score > 0 || state.quiz.answered)) endQuiz();
  else goHome();
}

function buildSummary(info) {
  var number = info.lesson.number;
  var reviseLine = 'எல்லாப் புள்ளிகளும் தெளிவாக உள்ளன. மிகவும் அருமை.';
  var reviseEn = 'Every point was clear.';
  if (info.revise.length) {
    var first = info.revise[0];
    reviseLine = 'இன்னும் பயிற்சி வேண்டியது, பாடம் ' + number + ' புள்ளி ' + first.index + '. பதில் ' + first.answer.ta + '.';
    reviseEn = 'Please revise point ' + first.index + ': ' + first.answer.en + '.';
    if (info.revise.length > 1) {
      reviseLine += ' மேலும் ' + (info.revise.length - 1) + ' புள்ளிகள் உள்ளன.';
      reviseEn += ' ' + (info.revise.length - 1) + ' more points need a look.';
    }
  }
  var ta = [
    'வணக்கம் அம்மா, அப்பா.',
    'நான் இன்று குரல் ஆசிரியர் செயலியில் படித்தேன்.',
    info.cls.label.ta + ', ' + info.sub.label.ta + '.',
    'பாடம் ' + number + '. ' + info.lesson.title.ta + '.',
    info.total + ' கேள்விகளில் நான் ' + info.correct + ' சரியாகச் சொன்னேன்.',
    'நட்சத்திரங்கள் ' + info.starSum + '.',
    reviseLine,
    'தயவுசெய்து இன்று மாலையில் இந்தப் புள்ளியை என்னுடன் கொஞ்சம் பேசுங்கள்.',
    'நன்றி.'
  ].join(' ');
  var en = [
    'Hello.',
    'Today I practised with the Tamil Voice Tutor.',
    info.cls.label.en + ', ' + info.sub.label.en + '.',
    'Lesson ' + number + ': ' + info.lesson.title.en + '.',
    'Score ' + info.correct + ' out of ' + info.total + '.',
    'Stars ' + info.starSum + '.',
    reviseEn
  ].join(' ');
  return { ta: ta, en: en, wa: ta + '\n\n' + en };
}

function finishLesson() {
  var session = state.tutor;
  var loc = locateLesson(session.lessonId);
  var lesson = loc.lesson;
  var results = session.results.slice();
  var total = results.length;
  var correct = results.filter(function (item) { return item.stars >= 2; }).length;
  var starSum = results.reduce(function (sum, item) { return sum + item.stars; }, 0);
  var avg = total ? starSum / total : 0;
  var rating = 0;
  if (avg >= 2.4) rating = 3;
  else if (avg >= 1.5) rating = 2;
  else if (avg >= 0.5) rating = 1;
  var revise = [];
  results.forEach(function (item, index) {
    if (item.stars >= 2) return;
    var question = lesson.questions[index];
    revise.push({ index: index + 1, prompt: question.prompt, answer: question.answer });
  });
  var summary = buildSummary({ cls: loc.cls, sub: loc.sub, lesson: lesson, correct: correct, total: total, starSum: starSum, revise: revise });
  state.recap = {
    cls: loc.cls,
    sub: loc.sub,
    lesson: lesson,
    results: results,
    correct: correct,
    total: total,
    starSum: starSum,
    rating: rating,
    revise: revise,
    summary: summary,
    seconds: estimateSeconds(summary.ta),
    playing: false,
    tick: null
  };
  persist(function (data) {
    if (!data.lessons) data.lessons = {};
    var prev = data.lessons[lesson.id] || {};
    data.lessons[lesson.id] = {
      lastCorrect: correct,
      lastTotal: total,
      bestCorrect: Math.max(prev.bestCorrect || 0, correct),
      at: new Date().toISOString()
    };
    data.lastSelection = { classId: loc.cls.id, subjectId: loc.sub.id, lessonId: lesson.id };
  });
  state.view = 'recap';
  render();
}

function playSummary() {
  if (!state.recap) return;
  if (state.recap.tick) clearInterval(state.recap.tick);
  var seconds = state.recap.seconds || 20;
  var started = Date.now();
  state.recap.playing = true;
  var button = document.getElementById('play-summary');
  var wave = document.getElementById('wave');
  var time = document.getElementById('sum-time');
  if (button) button.classList.add('is-on');
  if (wave) wave.classList.add('is-on');
  state.recap.tick = setInterval(function () {
    var elapsed = Math.min(seconds, Math.round((Date.now() - started) / 1000));
    if (time) time.textContent = fmt(elapsed);
  }, 250);
  TVTSpeech.speak(state.recap.summary.ta, 'ta', { rate: 0.9 }).then(function () {
    if (!state.recap) return;
    state.recap.playing = false;
    if (state.recap.tick) clearInterval(state.recap.tick);
    state.recap.tick = null;
    if (time) time.textContent = fmt(seconds);
    if (button) button.classList.remove('is-on');
    if (wave) wave.classList.remove('is-on');
  });
}

function rememberSelection() {
  persist(function (data) {
    data.lang = state.lang;
    data.lastSelection = {
      classId: state.classId,
      subjectId: state.subjectId,
      lessonId: state.lessonId
    };
  });
}

function pickClass(id) {
  var cls = null;
  var i;
  for (i = 0; i < state.content.classes.length; i++) {
    if (state.content.classes[i].id === id) cls = state.content.classes[i];
  }
  if (!cls || !cls.subjects || !cls.subjects.length) return;
  state.classId = cls.id;
  state.subjectId = cls.subjects[0].id;
  state.lessonId = cls.subjects[0].lessons[0].id;
  state.sheet = null;
  rememberSelection();
  render();
}

function pickSubject(id) {
  var loc = currentBundle();
  if (!loc) return;
  var sub = null;
  var i;
  for (i = 0; i < loc.cls.subjects.length; i++) {
    if (loc.cls.subjects[i].id === id) sub = loc.cls.subjects[i];
  }
  if (!sub) return;
  state.subjectId = sub.id;
  state.lessonId = sub.lessons[0].id;
  state.sheet = null;
  rememberSelection();
  render();
}

function pickLesson(id) {
  var found = locateLesson(id);
  if (!found) return;
  state.classId = found.cls.id;
  state.subjectId = found.sub.id;
  state.lessonId = found.lesson.id;
  state.sheet = null;
  rememberSelection();
  render();
}

function freshAskSession(showType) {
  return {
    phase: 'ask',
    hintUsed: false,
    hintOpen: false,
    showType: showType,
    note: showType ? 'unsupported' : '',
    last: null,
    checking: false
  };
}

function startLesson() {
  stopListening();
  TVTSpeech.cancel();
  cleanupQuizTimers();
  state.quiz = null;
  var lesson = currentBundle().lesson;
  state.tutor = freshAskSession(!TVTSpeech.recognitionSupported());
  state.tutor.lessonId = lesson.id;
  state.tutor.index = 0;
  state.tutor.results = [];
  state.view = 'tutor';
  state.sheet = null;
  rememberSelection();
  render();
  speakQuestion(activeQuestion());
}

function startQuiz() {
  stopListening();
  TVTSpeech.cancel();
  cleanupQuizTimers();
  var lesson = currentBundle().lesson;
  state.quiz = freshAskSession(!TVTSpeech.recognitionSupported());
  state.quiz.lessonId = lesson.id;
  state.quiz.queue = shuffle(lesson.questions);
  state.quiz.cursor = 0;
  state.quiz.score = 0;
  state.quiz.streak = 0;
  state.quiz.bestStreak = 0;
  state.quiz.timeLeft = 120;
  state.quiz.answered = 0;
  state.quiz.over = false;
  state.view = 'quiz';
  state.sheet = null;
  render();
  state.quiz.timer = setInterval(function () {
    if (!state.quiz || state.quiz.over) return;
    state.quiz.timeLeft -= 1;
    paintTimer();
    if (state.quiz.timeLeft <= 0) endQuiz();
  }, 1000);
  speakQuestion(activeQuestion(), { rate: 1.02 });
}

function paintTimer() {
  var el = document.getElementById('quiz-time');
  if (!el || !state.quiz) return;
  el.textContent = fmt(state.quiz.timeLeft);
  el.classList.toggle('urgent', state.quiz.timeLeft <= 15);
}

function goHome() {
  stopListening();
  TVTSpeech.cancel();
  cleanupQuizTimers();
  if (state.recap && state.recap.tick) clearInterval(state.recap.tick);
  state.quiz = null;
  state.view = 'home';
  state.sheet = null;
  render();
}

function onHint() {
  if (!state.tutor) return;
  var question = activeQuestion();
  if (state.tutor.phase === 'ask') state.tutor.hintUsed = true;
  state.tutor.hintOpen = !state.tutor.hintOpen;
  render();
  if (state.tutor.hintOpen && question && question.hint) {
    var lang = state.lang === 'en' ? 'en' : 'ta';
    TVTSpeech.speak(question.hint[lang], lang);
  }
}

function onRetry() {
  if (!state.tutor) return;
  TVTSpeech.cancel();
  stopListening();
  state.tutor.phase = 'ask';
  state.tutor.last = null;
  state.tutor.note = '';
  state.tutor.hintOpen = false;
  render();
}

function onNext() {
  var session = state.tutor;
  if (!session || !session.last) return;
  TVTSpeech.cancel();
  session.results.push(session.last);
  var lesson = locateLesson(session.lessonId).lesson;
  if (session.results.length >= lesson.questions.length) {
    finishLesson();
    return;
  }
  session.index += 1;
  session.phase = 'ask';
  session.last = null;
  session.hintUsed = false;
  session.hintOpen = false;
  session.note = '';
  render();
  speakQuestion(activeQuestion());
}

function setLang(lang) {
  if (lang !== 'ta' && lang !== 'en') return;
  state.lang = lang;
  document.documentElement.lang = lang === 'en' ? 'en' : 'ta';
  persist(function (data) { data.lang = lang; });
  render();
  if ((state.view === 'tutor' && state.tutor && state.tutor.phase === 'ask') || (state.view === 'quiz' && state.quiz && state.quiz.phase === 'ask')) {
    speakQuestion(activeQuestion());
  }
}

function noteHtml(session) {
  if (!session || !session.note || !TVTSpeech.prompts[session.note]) return '';
  var prompt = TVTSpeech.prompts[session.note];
  return '<p class="note" role="status">' + esc(prompt.ta) + ' ' + esc(prompt.en) + '</p>';
}

function typeHtml(session) {
  if (!session || !session.showType) return '';
  var inputLang = state.lang === 'en' ? 'en' : 'ta';
  return '<form id="type-form" class="type-box">' +
    '<label for="type-input">' + esc(ui('typeLabel')) + '</label>' +
    '<div class="type-row">' +
    '<input id="type-input" name="answer" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" lang="' + inputLang + '">' +
    '<button type="submit">' + esc(ui('check')) + '</button>' +
    '</div></form>';
}

function loadingHtml() {
  return '<p class="loading">' + esc(ui('loading')) + '</p>' + footer();
}

function errorHtml() {
  return '<h1 class="title">' + esc(ui('pick')) + '</h1><p class="note">' + esc(ui('loadFail')) + '</p>' +
    '<button class="go" type="button" data-action="reload">' + esc(ui('retry')) + '</button>' + footer();
}

function homeHtml() {
  var loc = currentBundle();
  var cls = loc.cls;
  var sub = loc.sub;
  var lesson = loc.lesson;
  var saved = state.progress && state.progress.lessons && state.progress.lessons[lesson.id];
  var lessonSmall = t(lesson.title);
  if (saved && saved.lastTotal) lessonSmall += ' · ' + saved.lastCorrect + '/' + saved.lastTotal;
  var quizSmall = ui('quizMin');
  var best = dailyBest();
  if (best) quizSmall += ' · ' + ui('today') + ' ' + best;
  return '<header class="top"><div class="lang" role="group" aria-label="Language">' +
    '<button type="button" data-action="lang" data-lang="ta" aria-pressed="' + (state.lang === 'ta') + '">தமிழ்</button>' +
    '<span class="lang-gap">|</span>' +
    '<button type="button" data-action="lang" data-lang="en" aria-pressed="' + (state.lang === 'en') + '">English</button>' +
    '</div></header>' +
    '<h1 class="title">' + esc(ui('pick')) + '<span class="spark">' + icon('spark') + '</span></h1>' +
    '<button type="button" class="choice choice-class" data-action="sheet" data-sheet="class">' +
    '<span class="choice-ico">' + icon('book') + '</span><span class="choice-copy"><strong>' + esc(t(cls.label)) + '</strong></span></button>' +
    '<button type="button" class="choice choice-subject" data-action="sheet" data-sheet="subject">' +
    '<span class="choice-ico">' + icon(sub.icon || 'globe') + '</span><span class="choice-copy"><strong>' + esc(t(sub.label)) + '</strong></span></button>' +
    '<button type="button" class="choice choice-lesson" data-action="sheet" data-sheet="lesson">' +
    '<span class="choice-ico">' + icon('flag') + '</span><span class="choice-copy"><strong>' +
    esc(state.lang === 'en' ? 'Lesson ' + lesson.number : 'பாடம் ' + lesson.number) +
    '</strong><small>' + esc(lessonSmall) + '</small></span></button>' +
    '<button type="button" class="go" data-action="start">' + esc(ui('start')) + '</button>' +
    '<button type="button" class="choice choice-quiz" data-action="quiz">' +
    '<span class="choice-ico">' + icon('mic') + '</span><span class="choice-copy"><strong>' + esc(ui('quiz')) + '</strong><small>' + esc(quizSmall) + '</small></span></button>' +
    footer();
}

function sheetHtml() {
  if (!state.sheet || !state.content) return '';
  var title = ui(state.sheet === 'class' ? 'classes' : state.sheet === 'subject' ? 'subjects' : 'lessons');
  var body = '';
  if (state.sheet === 'class') {
    classesSorted().forEach(function (cls) {
      var open = cls.subjects && cls.subjects.length;
      var selected = cls.id === state.classId ? ' selected' : '';
      body += '<button type="button" class="opt' + selected + '" data-action="pick-class" data-id="' + esc(cls.id) + '"' + (open ? '' : ' disabled') + '>' +
        '<span>' + esc(t(cls.label)) + '</span><span>' + (open ? '' : esc(ui('soon'))) + '</span></button>';
    });
  } else if (state.sheet === 'subject') {
    var cls = currentBundle().cls;
    cls.subjects.forEach(function (sub) {
      var selected = sub.id === state.subjectId ? ' selected' : '';
      body += '<button type="button" class="opt' + selected + '" data-action="pick-subject" data-id="' + esc(sub.id) + '"><span>' + esc(t(sub.label)) + '</span></button>';
    });
  } else {
    var sub = currentBundle().sub;
    sub.lessons.forEach(function (lesson) {
      var selected = lesson.id === state.lessonId ? ' selected' : '';
      var name = (state.lang === 'en' ? 'Lesson ' : 'பாடம் ') + lesson.number + ' · ' + t(lesson.title);
      body += '<button type="button" class="opt' + selected + '" data-action="pick-lesson" data-id="' + esc(lesson.id) + '"><span>' + esc(name) + '</span></button>';
    });
  }
  return '<div class="sheet-back" data-action="close-sheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
    '<div class="handle"></div><h2>' + esc(title) + '</h2>' + body + '</div></div>';
}

function tutorHtml() {
  var session = state.tutor;
  var loc = locateLesson(session.lessonId);
  var question = loc.lesson.questions[session.index];
  var total = loc.lesson.questions.length;
  var dots = '';
  var i;
  for (i = 0; i < total; i++) {
    var cls = i < session.results.length ? 'done' : i === session.index ? 'on' : '';
    dots += '<i class="' + cls + '"></i>';
  }
  var feedback = '';
  if (session.phase === 'feedback' && session.last) {
    var line = TVTSpeech.feedbackLine(session.last.stars);
    var heard = session.last.raw ? '<p class="heard">' + esc(ui('heard')) + ': ' + esc(session.last.raw) + '</p>' : '';
    var cap = session.hintUsed ? '<p class="heard">' + esc(ui('hintCap')) + '</p>' : '';
    var aiLine = session.last.aiFallback && state.ai ? '<p class="heard">AI unreachable – used offline grading</p>' : '';
    var nextLabel = session.index + 1 >= total ? ui('recap') : ui('next');
    feedback = '<div id="feedback-block"><div class="feedback" role="status"><div class="feedback-top">' +
      icon(session.last.stars >= 1 ? 'check' : 'bulb') +
      '<p><strong>' + esc(line.ta) + ' ' + esc(line.en) + '</strong></p></div>' +
      starsHtml(session.last.stars) + heard + cap + aiLine + '</div>' +
      '<div class="nav-row"><button type="button" class="btn-ghost" data-action="retry">' + esc(ui('retry')) + '</button>' +
      '<button type="button" class="btn-next" data-action="next">' + esc(nextLabel) + '</button></div></div>';
  }
  var hint = '';
  if (session.hintOpen && question.hint) {
    hint = '<div class="hint-pop" id="hint-pop">' + esc(t(question.hint)) + '</div>';
  }
  var checking = session.checking ? '<p class="hold">' + esc(ui('checking')) + '</p>' : '';
  return '<header class="bar"><button type="button" class="icon-btn" data-action="home" aria-label="' + esc(ui('back')) + '">' + icon('back') + '</button>' +
    '<h1 class="bar-title teal"><span class="spark">' + icon('spark') + '</span>' + esc(ui('tutor')) + '</h1><span></span></header>' +
    '<p class="step">' + esc((session.index + 1) + ' / ' + total) + '</p><div class="dots" aria-hidden="true">' + dots + '</div>' +
    '<div class="q-card"><p class="q-text">' + esc(t(question.prompt)) + '</p>' +
    '<button type="button" class="speak" data-action="replay" aria-label="' + esc(ui('play')) + '">' + icon('speaker') + '</button></div>' +
    '<p id="voice-warn" class="warn" hidden></p>' +
    '<div class="mic-wrap"><button type="button" id="mic-btn" class="mic" aria-pressed="false" aria-label="' + esc(ui('hold')) + '"' + (session.checking ? ' disabled' : '') + '>' + icon('mic') + '</button>' +
    '<p id="hold-label" class="hold">' + esc(session.checking ? ui('checking') : ui('hold')) + '</p></div>' +
    '<p id="interim" class="interim" hidden></p>' + checking + noteHtml(session) + feedback + hint +
    '<div class="actions"><button type="button" class="hint-btn" data-action="hint"><span class="bulb">' + icon('bulb') + '</span>' + esc(ui('hint')) + '</button>' +
    '<button type="button" class="linkish" data-action="type-show">' + esc(ui('type')) + '</button></div>' +
    typeHtml(session) + footer();
}

function recapHtml() {
  var recap = state.recap;
  var chip;
  if (!recap.revise.length) {
    chip = '<div class="revise"><span class="mini">' + icon('book') + '</span><span>' + esc(ui('allClear')) + '</span></div>';
  } else {
    var first = recap.revise[0];
    var label = ui('revise') + ': ' + (state.lang === 'en' ? 'Lesson ' : 'பாடம் ') + recap.lesson.number + ' ' + ui('point') + ' ' + first.index;
    var more = '';
    if (recap.revise.length > 1) more = '<small>' + esc(ui('andMore').replace('{n}', String(recap.revise.length - 1))) + '</small>';
    var list = recap.revise.map(function (item) {
      return '<li>' + esc(ui('point')) + ' ' + item.index + ' · ' + esc(t(item.answer)) + '</li>';
    }).join('');
    chip = '<div class="revise"><span class="mini">' + icon('book') + '</span><span><strong>' + esc(label) + '</strong>' + more + '</span></div><ul class="revise-list">' + list + '</ul>';
  }
  var bars = '';
  var b;
  for (b = 0; b < 8; b++) bars += '<i></i>';
  var href = 'https://wa.me/?text=' + encodeURIComponent(recap.summary.wa);
  return '<header class="bar"><button type="button" class="icon-btn" data-action="home" aria-label="' + esc(ui('back')) + '">' + icon('back') + '</button>' +
    '<h1 class="bar-title green">' + esc(ui('recap')) + ' <span class="spark">' + icon('book') + '</span></h1><span></span></header>' +
    '<div class="score-card"><p class="score"><span>' + recap.correct + '</span><span class="of">/' + recap.total + '</span></p>' +
    starsHtml(recap.rating) + '</div>' + chip +
    '<a class="wa" id="send-parent" data-action="send-parent" target="_blank" rel="noopener noreferrer" href="' + esc(href) + '">' +
    icon('wa') + '<span>' + esc(ui('send')) + '</span>' + icon('chevron') + '</a>' +
    '<div class="player"><button type="button" id="play-summary" data-action="play-summary" aria-label="' + esc(ui('play')) + '">' + icon('play') + '</button>' +
    '<span class="wave" id="wave">' + bars + '</span><span id="sum-time">' + esc(fmt(recap.seconds)) + '</span></div>' +
    '<details class="summary-text"><summary>' + esc(ui('readSummary')) + '</summary><p>' + esc(recap.summary.ta) + '</p><p>' + esc(recap.summary.en) + '</p></details>' +
    footer();
}

function quizHtml() {
  var quiz = state.quiz;
  var question = quiz.queue[quiz.cursor];
  var banner = '';
  if (quiz.phase === 'reveal' && quiz.last) {
    var good = quiz.last.stars >= 2;
    var answer = good ? ui('correctBang') : ui('answerIs') + ': ' + t(question.answer);
    banner = '<div class="banner ' + (good ? 'good' : 'bad') + '" role="status">' + esc(answer) +
      (quiz.last.raw ? '<br><span>' + esc(ui('heard')) + ': ' + esc(quiz.last.raw) + '</span>' : '') + '</div>';
  }
  return '<header class="bar"><button type="button" class="icon-btn" data-action="quit" aria-label="' + esc(ui('endGame')) + '">' + icon('back') + '</button>' +
    '<h1 class="bar-title teal">' + esc(ui('quiz')) + '</h1>' +
    '<button type="button" class="end-link" data-action="quit">' + esc(ui('endGame')) + '</button></header>' +
    '<div class="stats"><div class="stat"><b id="quiz-time"' + (quiz.timeLeft <= 15 ? ' class="urgent"' : '') + '>' + esc(fmt(quiz.timeLeft)) + '</b><span>' + esc(ui('time')) + '</span></div>' +
    '<div class="stat"><b class="streak">' + icon('flame') + quiz.streak + '</b><span>' + esc(ui('streak')) + '</span></div>' +
    '<div class="stat"><b>' + quiz.score + '</b><span>' + esc(ui('score')) + '</span></div></div>' +
    '<div class="q-card"><p class="q-text">' + esc(t(question.prompt)) + '</p>' +
    '<button type="button" class="speak" data-action="replay" aria-label="' + esc(ui('play')) + '">' + icon('speaker') + '</button></div>' +
    '<p id="voice-warn" class="warn" hidden></p>' +
    '<div class="mic-wrap"><button type="button" id="mic-btn" class="mic" aria-pressed="false" aria-label="' + esc(ui('hold')) + '">' + icon('mic') + '</button>' +
    '<p id="hold-label" class="hold">' + esc(ui('hold')) + '</p></div>' +
    '<p id="interim" class="interim" hidden></p>' + noteHtml(quiz) + banner +
    (quiz.phase === 'ask' ? '<div class="actions"><span></span><button type="button" class="linkish" data-action="type-show">' + esc(ui('type')) + '</button></div>' + typeHtml(quiz) : '') +
    '<p class="fine">' + esc(ui('today')) + ': ' + dailyBest() + '</p>';
}

function quizEndHtml() {
  var quiz = state.quiz;
  var high = quiz.isNew ? '<p class="high">' + esc(ui('newHigh')) + '</p>' : '';
  return '<header class="bar"><button type="button" class="icon-btn" data-action="home" aria-label="' + esc(ui('home')) + '">' + icon('back') + '</button>' +
    '<h1 class="bar-title teal">' + esc(ui('timesUp')) + '</h1><span></span></header>' +
    '<div class="score-card end-card"><p class="end-score">' + quiz.score + '</p><p class="heard">' + esc(ui('score')) + '</p>' +
    '<p class="heard">' + esc(ui('bestStreak')) + ': ' + (quiz.bestStreak || 0) + '</p>' + high +
    '<p class="heard">' + esc(ui('today')) + ': ' + quiz.high + '</p></div>' +
    '<button type="button" class="go" data-action="play-again">' + esc(ui('playAgain')) + '</button>' +
    '<button type="button" class="btn-ghost wide" data-action="home">' + esc(ui('home')) + '</button>' + footer();
}

function viewHtml() {
  if (state.loadError) return errorHtml();
  if (!state.content) return loadingHtml();
  if (state.view === 'tutor' && state.tutor) return tutorHtml();
  if (state.view === 'recap' && state.recap) return recapHtml();
  if (state.view === 'quiz' && state.quiz) return quizHtml();
  if (state.view === 'quizend' && state.quiz) return quizEndHtml();
  return homeHtml();
}

function render() {
  if (state.holding || state.rec) stopListening();
  var root = document.getElementById('app');
  if (!root) return;
  try {
    var sheet = state.view === 'home' ? sheetHtml() : '';
    root.innerHTML = viewHtml() + sheet;
    bind();
    afterRender();
  } catch (err) {
    root.textContent = 'Something went wrong. ' + (err && err.message ? err.message : '');
    console.error(err);
  }
}

function afterRender() {
  updateVoiceWarning();
  paintTimer();
  var note = document.getElementById('ai-note');
  if (note) note.textContent = state.ai ? 'AI grading is on' : 'AI key not set – using offline grading';
}

function onMicDown(event) {
  if (event.button !== undefined && event.button !== 0) return;
  event.preventDefault();
  try { event.currentTarget.setPointerCapture(event.pointerId); } catch (err) { /* desktop without capture still gets pointerup */ }
  beginHold();
}

function onMicKeyDown(event) {
  if (event.repeat) return;
  if (event.key !== ' ' && event.key !== 'Enter') return;
  event.preventDefault();
  beginHold();
}

function onMicKeyUp(event) {
  if (event.key !== ' ' && event.key !== 'Enter') return;
  event.preventDefault();
  endHold();
}

function onTypeSubmit(event) {
  event.preventDefault();
  if (state.view === 'quiz' && state.quiz && state.quiz.phase !== 'ask') return;
  var input = document.getElementById('type-input');
  var text = input ? input.value.trim() : '';
  if (!text) {
    showVoiceNote('no-speech');
    return;
  }
  if (state.view === 'tutor' && state.tutor && state.tutor.phase === 'feedback') {
    state.tutor.phase = 'ask';
    state.tutor.last = null;
  }
  submitAnswer(text, [text]);
}

function onClick(event) {
  var el = event.target.closest('[data-action]');
  if (!el) return;
  var action = el.getAttribute('data-action');
  if (action === 'lang') { setLang(el.getAttribute('data-lang')); return; }
  if (action === 'sheet') { state.sheet = el.getAttribute('data-sheet'); render(); return; }
  if (action === 'close-sheet') {
    if (event.target.closest('.sheet')) return;
    state.sheet = null;
    render();
    return;
  }
  if (action === 'pick-class') { pickClass(el.getAttribute('data-id')); return; }
  if (action === 'pick-subject') { pickSubject(el.getAttribute('data-id')); return; }
  if (action === 'pick-lesson') { pickLesson(el.getAttribute('data-id')); return; }
  if (action === 'start') { startLesson(); return; }
  if (action === 'quiz') { startQuiz(); return; }
  if (action === 'home') { goHome(); return; }
  if (action === 'replay') { speakQuestion(activeQuestion()); return; }
  if (action === 'hint') { onHint(); return; }
  if (action === 'type-show') { openType(''); return; }
  if (action === 'retry') { onRetry(); return; }
  if (action === 'next') { onNext(); return; }
  if (action === 'send-parent') { playSummary(); return; }
  if (action === 'play-summary') { event.preventDefault(); playSummary(); return; }
  if (action === 'play-again') { playAgain(); return; }
  if (action === 'quit') { quitQuiz(); return; }
  if (action === 'reload') { window.location.reload(); }
}

function playAgain() {
  var lessonId = state.quiz && state.quiz.lessonId;
  cleanupQuizTimers();
  state.quiz = null;
  if (lessonId) {
    var found = locateLesson(lessonId);
    if (found) {
      state.classId = found.cls.id;
      state.subjectId = found.sub.id;
      state.lessonId = found.lesson.id;
    }
  }
  startQuiz();
}

function bind() {
  var root = document.getElementById('app');
  root.onclick = onClick;
  var mic = document.getElementById('mic-btn');
  if (mic) {
    mic.addEventListener('pointerdown', onMicDown);
    mic.addEventListener('contextmenu', function (event) { event.preventDefault(); });
    mic.addEventListener('keydown', onMicKeyDown);
    mic.addEventListener('keyup', onMicKeyUp);
  }
  var form = document.getElementById('type-form');
  if (form) form.addEventListener('submit', onTypeSubmit);
}

function onKey(event) {
  if (event.key === 'Escape' && state.sheet) {
    state.sheet = null;
    render();
  }
}

function onGlobalPointerUp() {
  if (state.holding) endHold();
}

async function refreshAi() {
  try {
    var res = await fetch('api/status', { cache: 'no-store' });
    if (!res.ok) throw new Error('status');
    var data = await res.json();
    state.ai = !!data.ai;
  } catch (err) {
    state.ai = false;
  }
  var note = document.getElementById('ai-note');
  if (note) note.textContent = state.ai ? 'AI grading is on' : 'AI key not set – using offline grading';
}

async function loadContent() {
  try {
    var res = await fetch('data/content.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('content');
    state.content = await res.json();
    ensureSelection();
    state.loadError = '';
  } catch (err) {
    state.loadError = 'content';
  }
  render();
}

function boot() {
  state.progress = TVTStore.load();
  if (state.progress.lang === 'en' || state.progress.lang === 'ta') state.lang = state.progress.lang;
  document.documentElement.lang = state.lang === 'en' ? 'en' : 'ta';
  if (state.progress.lastSelection) {
    state.classId = state.progress.lastSelection.classId || state.classId;
    state.subjectId = state.progress.lastSelection.subjectId || state.subjectId;
    state.lessonId = state.progress.lastSelection.lessonId || state.lessonId;
  }
  render();
  loadContent();
  refreshAi();
  if (window.speechSynthesis) {
    try { window.speechSynthesis.getVoices(); } catch (err) { /* ignore */ }
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', updateVoiceWarning);
    } else {
      window.speechSynthesis.onvoiceschanged = updateVoiceWarning;
    }
  }
  document.addEventListener('keydown', onKey);
  document.addEventListener('pointerup', onGlobalPointerUp);
  document.addEventListener('pointercancel', onGlobalPointerUp);
}

boot();
