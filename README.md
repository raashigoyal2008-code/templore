# Templore

**Your voice. Your faith. Your journey.**

Templore is a voice-first temple visit planner for Jaipur, made for the **Scaler × Wispr Flow Build for Bharat Hackathon** theme **Everyday access for all**. Devotees often have to search several websites or call around for hours and access information. Templore gives older devotees, people with mobility limitations, families and visitors who prefer speaking a single place to describe a visit and see what to confirm.

## Run with Docker

1. Install and start Docker Desktop, or install Docker Engine with Compose on Linux.
2. Open a terminal in the folder that contains `docker-compose.yml`.
3. Run this command.

   ```sh
   docker compose up
   ```

4. Open **http://localhost:3000** directly in current desktop Google Chrome. Use Ctrl+C in the terminal to stop the app. After editing files, run `docker compose up --build` to rebuild the image.

Compose maps host port 3000 to port 3000 inside the container. If your computer already uses port 3000, copy `.env.example` to `.env`, set `TEMPLORE_PORT=3001`, and open http://localhost:3001. Compose may need internet to pull its Node base image on the first run.

## Run without Docker

Install Node.js 22 or newer, open a terminal in the same folder, and run:

```sh
node server.mjs
```

Open **http://localhost:3000**. There are no npm packages to install. The package file also exposes `npm start`, `npm test` and `npm run build` if npm is available.

```sh
node --test
node build.mjs
```

The build checks the JavaScript and dataset, then copies the public files to `dist/`. The default Node server uses `public/`. Docker serves the built `dist/` folder.

### Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `TEMPLORE_PORT` | `3000` | Host port for Docker Compose. Optional in `.env`. |
| `PORT` | `3000` | Listening port for the standalone Node process. Pass it through your terminal or hosting provider. |
| `WEB_ROOT` | `public` | Optional server asset directory relative to the project. Docker uses `dist`. |

All features are configured without API keys and the app starts without `.env`. There is no optional AI integration or paid service configured.

## How it works

- Choose English, हिन्दी or Hinglish, then tap the microphone. Templore displays a real speech transcript for review. Edit any misheard words or record again, then choose **Use this transcript**.
- The planner extracts city or temple, time, onsite time budget, return deadline, older companions, access, deity, ritual and explicit language preferences. It asks up to two follow-up questions and keeps confirmed details for the session. You can answer by voice or type.
- The plan shows up to two Jaipur options and the reasons, provisional or suggested visit windows, access evidence, source links and precautions. Listen to a concise summary, copy or share the full plan, modify by voice or text, or start over.
- Browser-native recognition and synthesis handle voice. A deterministic JavaScript planner reads the five-temple dataset and updates tab-memory state. The Node server only serves static files. There are no JavaScript libraries, remote fonts or CDN assets. The only container dependency is the Node base image.
- The interface uses labelled controls, visible focus, keyboard navigation, status messages, readable text, a text alternative to speech and reduced-motion support.

## Browsers, internet and privacy

Use current **desktop Google Chrome on localhost or HTTPS** for the demo. Other browsers may expose the API while restricting the speech service, the recording language or playback. Voice support varies by operating system, browser, policy and device. Hindi uses `hi-IN`. Hinglish also uses `hi-IN` and accepts either script after recognition. The browser chooses a single recognition locale for each turn, so mixed-language transcription is best effort. Hindi questions and audio summaries are available. The general interface and detailed cards are in English. Installed synthesis voices vary, and Hinglish summaries use English audio.

Typing and planning run locally after the app loads. Browser speech recognition usually needs internet and may send microphone audio to the browser vendor for processing. Playback may use a device voice or browser-provided voice. Templore does not record audio, save transcripts, create user accounts, or use analytics. Reloading or starting over clears the conversation. Share hands itinerary text to the system share sheet where available, with clipboard fallback. See [Web Speech API behaviour](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API).

## Source data and limitations

The dataset has five Jaipur temples. Identity and descriptive source material were reviewed on 29 November 2026. The Moti Dungri temple site labels its general windows as aarti timings and gives varying individual listings. Check actual entry, darshan, festival timings and rituals directly. No continuous step-free or wheelchair route is verified for this dataset. When an access restriction is given, the app offers leads to confirm or reports that no option fits. Duration estimates are planning assumptions for time onsite. The app does not calculate travel time, predict queues, schedule bookings or verify same-day availability. A deadline assumes Jaipur local time and requires your own return-travel buffer. Coverage is limited to named dataset temples and common location phrasing.

- Moti Dungri Ganesh Temple. [Temple website](https://www.motidungri.com/)
- Govind Dev Ji Temple. [Incredible India](https://www.incredibleindia.gov.in/en/rajasthan/jaipur/govind-dev-ji-temple)
- Birla Mandir. [Rajasthan Tourism](https://www.tourism.rajasthan.gov.in/birla-temple.html)
- Galtaji and Akshardham. [Rajasthan Tourism Jaipur guide](https://www.tourism.rajasthan.gov.in/jaipur.html)

Extraction is pattern-based and can miss uncommon temple names, spelling, accents, dates, number words or indirect phrasing. For corrections, use short phrases such as “change to evening,” “only 45 minutes,” or “any temple.” The image is generated artwork illustrating Jaipur-region architecture.

## Verify Docker and record a real voice demo

1. Run `docker compose config` and check that the default published and target ports are 3000. Run `docker compose up --build`; open **http://localhost:3000** in Chrome. The page should say **Where would you like to go?**
2. Start recording your screen with microphone audio. Pick English. Tap the large microphone and allow access in Chrome. Say “I want to visit a temple in Jaipur with my grandmother. She can’t climb stairs.”
3. Wait for the transcript, correct it if needed, then select **Use this transcript**. Let the spoken time question finish or choose **Stop audio**. Tap the microphone and say “Morning, before lunch.” Confirm the second transcript.
4. Show the access confirmation warning, the proposed timing and its source. Select **Listen to plan**. Record system audio too if you want viewers to hear the reply.
5. After playback, choose **Modify visit**, tap the microphone, and say “Change to 10 AM.” Confirm and show the revised window. Show **Copy** or **Share**.
6. For Hindi, start over, choose हिन्दी and say “मुझे जयपुर में सुबह नौ बजे दादी के साथ मंदिर जाना है। उन्हें सीढ़ियाँ चढ़ने में दिक्कत है।” If spoken number words are misinterpreted, edit the transcript to use “९ बजे.” For Hinglish, start with the prompt shown in the app.
7. To test recovery, block microphone permission from Chrome site controls, reload, and tap the microphone. Use **Type instead** and finish the same plan. Restore microphone permission, reload, and retry. Try silence or disconnect recognition from the internet to verify the provider’s corresponding error or timeout.

The automated suite checks extraction in three input styles, missing details, location handling, deadline and duration filtering, verified access priority, speech errors and recognition/playback exclusion. Speech event tests use a test double. Real recognition and synthesis depend on the device/browser and should be exercised through the recording steps.

## Put it on GitHub

Create an empty GitHub repository named `templore`. Leave GitHub's auto-generated README and ignore-file options unchecked. From the **Templore** folder, run the commands below, replacing `YOUR-USERNAME` with your GitHub username. Git may ask you to set your name/email or sign in before committing or pushing.

```sh
git init -b main
git add .
git status --short
git commit -m "Build Templore voice-first temple planner"
git remote add origin https://github.com/YOUR-USERNAME/templore.git
git push -u origin main
```

Inspect the staged file list before committing. `.env` is ignored. If you already initialized the repository or configured a remote, skip the corresponding commands.

## Optional HTTPS deployment

A static hosting service can serve the built files. Set it to run `node build.mjs` with Node.js 22+ and publish `dist/`, then use the platform’s HTTPS URL. There is no backend configuration or secret to provide. Alternatively, deploy the Dockerfile on a container host, route the platform's HTTPS endpoint to port 3000, and allow microphone access on that hostname. Open the URL directly in Chrome and repeat the demo. Hosting fees and browser speech capabilities depend on the provider and environment.

## Next improvements

Verify routes with temple staff and wheelchair users, including entrances, thresholds and drop-off. Improve extraction for locality names and number words, translate all UI copy, and broaden browser and assistive-technology testing.

