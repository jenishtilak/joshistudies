# Tamil Voice Tutor (குரல் ஆசிரியர்)

A voice-first tutor for Tamil Nadu school students, Classes 1–10, in Tamil-medium or English-medium classrooms. A child picks a lesson, hears the question, holds a microphone to answer, and gets spoken Tamil feedback. At the end, the app speaks a short summary a parent can also receive on WhatsApp.

This is a Round 2 submission for the Scaler × Wispr Flow hackathon **India Runs on Voice**, theme **Inclusive education**.

The repository root `index.html` is a separate Study Buddy site (joshistudies.in) and is not part of this tutor. The tutor lives in `voice-tutor/`.

## Run it

From this folder:

```bash
docker compose up --build
```

Then open [http://localhost:3000](http://localhost:3000).

`docker compose up` is enough after the image has been built once. No `.env` file is required. The home screen (pick a class, subject, and lesson) is the page on port 3000.

To stop it: `docker compose down`.

## What a child can do

1. **Pick a lesson.** Big cards for class, subject, and lesson, plus a தமிழ் / English toggle. Classes without lessons yet say “Soon”.
2. **Tutor session.** The question is shown in large type and spoken aloud. The child holds the round mic and answers in Tamil, English, or a mix. The app matches key points, including misspellings, transliterations, and Tamil/English synonyms, then speaks feedback in Tamil and awards 0–3 stars. A missing point opens a hint. Try again, or type the answer if the mic is blocked.
3. **Recap.** Score, stars, and the points to revise. **Send to parent** speaks a Tamil summary of about 20 seconds and opens a `wa.me` link with the same summary. The headphones row plays that summary again. The words are also on screen.
4. **Voice Quiz Game – 2 min.** Rapid questions from the lesson, a streak counter, and a daily high score kept in `localStorage`.

There is no login and no database. Lessons are JSON. Progress stays in the browser.

## Content

- Class 9 Social Science: 3 lessons × 5 questions (Tamil Nadu, the Indian Constitution, the Industrial Revolution), each in Tamil and English with key points.
- Also ready: Class 3 EVS (our India), Class 6 Science (food, water, and air), Class 8 Social Science (the freedom struggle).
- Classes 1, 2, 4, 5, 7, and 10 appear in the picker and are marked “Soon”.

## Browser support

**Chrome is the one to use** (desktop or a cheap Android phone). The tutor uses the Web Speech API:

- `speechSynthesis` speaks questions, Tamil feedback, and the parent summary. It prefers a `ta-IN` voice. If the phone has no Tamil voice, the words stay on screen and a short note says so.
- `SpeechRecognition` (`webkitSpeechRecognition`) listens while the mic is held, in `ta-IN` or `en-IN` to match the toggle.

Edge also exposes these APIs. Safari’s speech recognition is limited; use **Type instead** there. Localhost and HTTPS are secure contexts, so the mic is allowed. A plain `http://` address that is not localhost will not get a mic; typing still works.

The mic needs a permission prompt and, on Chrome, an internet connection, because Chrome sends the audio to Google’s speech service. That is the browser, not this server. If permission is denied, the network fails, nobody speaks, the room is too noisy, or the hold runs long, the app asks again in Tamil and offers the keyboard.

## Architecture

```
Browser
  index.html + css/styles.css + js/app.js
  js/speech.js     speechSynthesis and hold-to-talk recognition
  js/grade.js      offline keyword and fuzzy matching
  js/store.js      localStorage (language, lesson scores, daily quiz best)
  data/content.json
        |
        | GET /api/status
        | POST /api/grade   (only if a key is set)
        v
Node server (voice-tutor/server.js, no npm dependencies)
  serves the files
  optional OpenAI-compatible grading
```

Docker runs that server from `node:20-alpine` and publishes port `3000`.

## Dependencies, cost, and what breaks

| Piece | Cost | If it is missing |
| --- | --- | --- |
| Node in the container | Free | The page is static. `node server.js` inside `voice-tutor/` also works. |
| npm packages | None | Nothing to install and no registry outage. |
| Nunito and Noto Sans Tamil | Free, SIL Open Font License, shipped in `voice-tutor/fonts/` | The phone’s own Tamil font is the fallback. |
| Web Speech recognition | $0 here. Chrome uses Google’s speech service and needs a network. | Type the answer. The lesson still grades. |
| Tamil text-to-speech voice | On the device. Many Android phones have one; some desktops do not. | Text stays on screen. A note explains the missing voice. |
| Optional model key | Pay per use if you set one. Default model `gpt-4o-mini` is a fraction of a cent per answer, and it depends on that vendor being up and the key having quota. | The app never calls out. See below. |

No Wispr account is required. The browser APIs are enough for the whole lesson, which keeps the demo runnable for judging.

## Without keys

Do not create a `.env` file. The home screen shows:

**AI key not set – using offline grading**

Answers are scored on the device by `js/grade.js`. Hints, stars, the quiz, and the parent summary all work.

If you do want a model to second-guess the transcript:

```bash
cp .env.example .env
# put a real key in OPENAI_API_KEY or LLM_API_KEY
docker compose up --build
```

The note changes to “AI grading is on”. The key stays on the server. If the model is down, that answer falls back to offline grading and the feedback says so. Placeholder values such as `your-key` are treated as unset.

`.env.example` lists `OPENAI_API_KEY`, `LLM_API_KEY`, `LLM_API_BASE`, and `LLM_MODEL`.

## Checks

```bash
cd voice-tutor && node --test test/grade.test.js
```

That checks every published Tamil and English answer, wrong answers, fuzzy matches, and that an empty key stays offline.

## A possible public page

After this folder is on the `main` branch, GitHub Pages can serve the static app at:

[https://www.joshistudies.in/voice-tutor/](https://www.joshistudies.in/voice-tutor/)

That host has no API key, so grading stays offline and the same note is shown. Speech still needs Chrome. The Pages site at the domain root is the other app and is unchanged.
