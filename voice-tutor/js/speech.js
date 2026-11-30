'use strict';

/* Browser speech: Tamil first, then a graceful fallback. No API key. */
(function (root) {
  var prompts = {
    'no-speech': {
      ta: 'உன் குரல் கேட்கவில்லை. மைக்கை அழுத்தி மீண்டும் பேசு.',
      en: 'I did not hear you. Hold the mic and try again.'
    },
    noise: {
      ta: 'சத்தம் அதிகமாக உள்ளது. அமைதியான இடத்தில் மீண்டும் சொல்.',
      en: 'That was too noisy. Try again in a quiet spot.'
    },
    timeout: {
      ta: 'நேரம் முடிந்தது. சுருக்கமாக பதில் சொல்.',
      en: 'Time is up. Say the answer in a few words.'
    },
    denied: {
      ta: 'மைக் அனுமதி இல்லை. கீழே தட்டச்சு செய்யலாம்.',
      en: 'Mic is blocked. You can type the answer below.'
    },
    unsupported: {
      ta: 'இந்த உலாவியில் மைக் இல்லை. தட்டச்சு செய்து பதில் சொல்.',
      en: 'This browser has no mic. Type your answer instead.'
    },
    network: {
      ta: 'குரல் சேவை இப்போது இல்லை. தட்டச்சு செய்து பதில் சொல்லலாம்.',
      en: 'Voice service is unavailable. Type your answer instead.'
    }
  };

  function feedbackLine(stars) {
    if (stars >= 3) return { ta: 'நன்று!', en: 'Good answer' };
    if (stars === 2) return { ta: 'கிட்டத்தட்ட சரி.', en: 'Almost there' };
    if (stars === 1) return { ta: 'ஒரு பகுதி சரி.', en: 'Partly right' };
    return { ta: 'பரவாயில்லை.', en: 'Let us try again' };
  }

  function spoken(stars) {
    if (stars >= 3) return 'நன்று! சரியான பதில்.';
    if (stars === 2) return 'கிட்டத்தட்ட சரி. இன்னும் ஒரு புள்ளி உள்ளது.';
    if (stars === 1) return 'ஒரு பகுதி சரி. குறிப்பைக் கேள்.';
    return 'பரவாயில்லை. குறிப்பைக் கேட்டு மீண்டும் சொல்.';
  }

  function synth() {
    return typeof window !== 'undefined' ? window.speechSynthesis : null;
  }

  function voiceList() {
    var engine = synth();
    if (!engine) return [];
    try { return engine.getVoices() || []; }
    catch (err) { return []; }
  }

  function pickVoice(lang) {
    var want = String(lang || 'ta').toLowerCase().slice(0, 2);
    var voices = voiceList();
    var i, code;
    for (i = 0; i < voices.length; i++) {
      code = String(voices[i].lang || '').toLowerCase().replace('_', '-');
      if (code.startsWith(want)) return voices[i];
    }
    return null;
  }

  function hasTamilVoice() {
    return !!pickVoice('ta');
  }

  function recognitionSupported() {
    return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  var keepAlive = null;
  var voicesPrimed = false;

  function cancel() {
    if (keepAlive) clearInterval(keepAlive);
    keepAlive = null;
    var engine = synth();
    if (!engine) return;
    try { engine.cancel(); } catch (err) { /* already idle */ }
  }

  function speakNow(text, lang, opts) {
    return new Promise(function (resolve) {
      var engine = synth();
      if (!engine || !text) {
        resolve({ spoken: false, reason: 'no-synth' });
        return;
      }
      cancel();
      var utterance = new SpeechSynthesisUtterance(text);
      var code = String(lang || 'ta').toLowerCase().startsWith('en') ? 'en-IN' : 'ta-IN';
      var voice = pickVoice(code);
      utterance.lang = code;
      if (voice) utterance.voice = voice;
      utterance.rate = opts && opts.rate ? opts.rate : 0.92;
      utterance.pitch = 1;
      var done = false;
      function finish(info) {
        if (done) return;
        done = true;
        if (keepAlive) clearInterval(keepAlive);
        keepAlive = null;
        resolve(info);
      }
      // Chrome pauses long Tamil utterances unless resume() is nudged.
      keepAlive = setInterval(function () {
        if (engine.speaking) {
          try { engine.resume(); } catch (err) { /* ignore */ }
        }
      }, 4000);
      utterance.onend = function () {
        finish({ spoken: true, fallback: !voice && code.startsWith('ta'), voice: voice ? voice.lang : '' });
      };
      utterance.onerror = function () {
        finish({ spoken: false, reason: 'error', fallback: !voice && code.startsWith('ta') });
      };
      try { engine.speak(utterance); }
      catch (err) { finish({ spoken: false, reason: 'error' }); }
    });
  }

  function speak(text, lang, opts) {
    var engine = synth();
    if (engine && !voiceList().length && !voicesPrimed) {
      return new Promise(function (resolve) {
        var settled = false;
        function go() {
          if (settled) return;
          settled = true;
          voicesPrimed = true;
          speakNow(text, lang, opts).then(resolve);
        }
        var timer = setTimeout(go, 350);
        if (typeof engine.addEventListener === 'function') {
          engine.addEventListener('voiceschanged', function () {
            clearTimeout(timer);
            go();
          }, { once: true });
        } else {
          engine.onvoiceschanged = function () {
            clearTimeout(timer);
            go();
          };
        }
      });
    }
    voicesPrimed = true;
    return speakNow(text, lang, opts);
  }

  root.TVTSpeech = {
    prompts: prompts,
    feedbackLine: feedbackLine,
    spoken: spoken,
    speak: speak,
    cancel: cancel,
    hasTamilVoice: hasTamilVoice,
    recognitionSupported: recognitionSupported,
    pickVoice: pickVoice
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
