# ROSTRUM

A public speaking trainer that runs in the browser. Pick a format, speak, and get a report on your delivery and content, with history so you can see whether you are actually improving.

Live: [rostrum-sage.vercel.app](https://rostrum-sage.vercel.app)

## Formats

| Format | What you practise |
|---|---|
| British Parliamentary | Timed debate speeches, with points of information from the opposing bench |
| World Schools | Timed debate speeches, with points of information |
| Discussion | Open-ended talks on a prompt |
| Script reading | Reading a written piece aloud, scored against the text |
| One-word prompt | Impromptu speaking from a single word |

## How it works

**Audio front end** (`js/audio.js`). Every ~45 ms the live mic yields a frame with loudness in dBFS, fundamental frequency, a voicing confidence, and spectral centroid. Pitch is autocorrelation with parabolic peak interpolation, with the lag search clamped to 60 to 450 Hz so it runs in real time.

**Transcription** (`js/speech.js`). The Web Speech API returns text segments but no word timings. Each segment is stamped with the window it arrived in, and the analysis layer spreads its words across the voiced frames inside that window, so every word carries a loudness and a pitch. Chrome's recogniser stops itself after silence; the wrapper restarts it and keeps one clock across restarts.

**Delivery and content analysis** (`js/analysis.js`). Pace, pauses (classified as breath, rhetorical, hesitation, or dead air by length and position), filler words, pitch variety, emphasis, and argumentative markers. All of it runs locally; nothing is sent anywhere.

**Read-aloud accuracy** (`js/accuracy.js`). Script reading has ground truth, so the transcript is aligned against the text with Needleman-Wunsch to find exactly which words were skipped, swapped, or added.

**The opponent** (`js/rebuttal.js`, `api/coach.js`). After a debate speech you get a rebuttal. With an Anthropic API key, a serverless proxy asks Claude for one that responds to what you actually said. Without a key, an offline engine pulls out your load-bearing sentences, works out which argumentative frames you relied on (rights, harm, and so on), and attacks those.

**Points of information** (`js/poi.js`). POIs have to appear instantly mid-speech, so they are built locally from a template bank seeded with terms from the motion. No network round trip.

**History** (`js/history.js`). A compact record of each run (no audio, no full transcript) is kept in localStorage, and the report charts your trend against it.

## Run

No build step. Serve the folder over localhost or HTTPS (the mic needs a secure context) and open it in Chrome:

```sh
npx serve .
```

For the Claude opponent, either set `ANTHROPIC_API_KEY` on the deployment or paste your own key in settings. The proxy only forwards to the Messages API and only allows a fixed list of models.

The practice scripts in `js/data-scripts.js` are original pieces written for this app.
