export const speechLocale = { en: 'en-IN', hi: 'hi-IN', mixed: 'hi-IN' };

const errors = {
  'not-allowed': 'Microphone access was blocked. Allow it in your browser or type below.',
  'service-not-allowed': 'This browser blocked its speech service. Try Chrome or type below.',
  'audio-capture': 'No microphone was available. Check your input device or type below.',
  'no-speech': 'I didn’t catch any words. Try again somewhere quieter, or type below.',
  network: 'The browser speech service could not connect. Check your internet or type below.',
  'language-not-supported': 'This speech language is unavailable. Try another language or type below.',
  aborted: 'Listening was interrupted. Try the microphone again or type below.',
};
export const speechError = code => errors[code] || 'Listening stopped unexpectedly. Try again or type below.';

export function createVoice(platform = window) {
  let recognition = null;
  let utterance = null;
  let timer;
  return {
    get canListen() {
      return !!(platform.isSecureContext && (platform.SpeechRecognition || platform.webkitSpeechRecognition));
    },
    get canSpeak() {
      return !!(platform.speechSynthesis && platform.SpeechSynthesisUtterance);
    },
    listen(language, callbacks) {
      if (recognition || utterance || !this.canListen) return false;
      const Recognition = platform.SpeechRecognition || platform.webkitSpeechRecognition;
      const active = new Recognition();
      recognition = active;
      let finalText = '';
      let failed = false;
      active.lang = speechLocale[language];
      active.interimResults = true;
      active.continuous = false;
      active.onstart = () => { if (recognition === active) callbacks.start(); };
      active.onresult = event => {
        if (recognition !== active) return;
        let interim = '';
        for (let index = event.resultIndex; index < event.results.length; index++) {
          const result = event.results[index];
          if (result.isFinal) finalText += result[0].transcript + ' ';
          else interim += result[0].transcript + ' ';
        }
        callbacks.preview((finalText + interim).trim());
      };
      active.onerror = event => {
        if (recognition !== active) return;
        failed = true;
        callbacks.error(speechError(event.error));
      };
      active.onend = () => {
        if (recognition !== active) return;
        recognition = null;
        clearTimeout(timer);
        if (!failed) {
          if (finalText.trim()) callbacks.result(finalText.trim());
          else callbacks.error(speechError('no-speech'));
        }
      };
      try {
        active.start();
        timer = setTimeout(() => {
          if (recognition !== active) return;
          recognition = null;
          active.abort();
          if (finalText.trim()) callbacks.result(finalText.trim());
          else callbacks.error('Listening timed out. Check your microphone and try again.');
        }, 20000);
        return true;
      } catch {
        recognition = null;
        callbacks.error('The microphone could not start. Check permissions or type below.');
        return false;
      }
    },
    stopListening() {
      try { recognition?.stop(); } catch { /* Already ending. */ }
    },
    speak(text, language, done) {
      if (recognition || utterance || !this.canSpeak) return false;
      const speech = new platform.SpeechSynthesisUtterance(text);
      speech.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
      const choices = platform.speechSynthesis.getVoices();
      speech.voice = choices.find(voice => voice.lang === speech.lang)
        || choices.find(voice => voice.lang.startsWith(speech.lang.slice(0, 2))) || null;
      speech.rate = 0.88;
      utterance = speech;
      const finish = error => {
        if (utterance !== speech) return;
        utterance = null;
        clearTimeout(timer);
        done(error);
      };
      speech.onend = () => finish(null);
      speech.onerror = () => finish('Audio playback failed. You can read the same response on screen.');
      try {
        platform.speechSynthesis.speak(speech);
        timer = setTimeout(() => {
          finish('Audio playback timed out. Try again.');
          platform.speechSynthesis.cancel();
        }, 60000);
        return true;
      } catch {
        finish('Audio playback could not start.');
        return false;
      }
    },
    stopSpeaking() {
      utterance = null;
      clearTimeout(timer);
      platform.speechSynthesis?.cancel();
    },
    reset() {
      const active = recognition;
      recognition = null;
      clearTimeout(timer);
      active?.abort();
      this.stopSpeaking();
    },
  };
}
