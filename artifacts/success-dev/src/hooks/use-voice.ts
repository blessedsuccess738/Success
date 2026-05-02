import { useState, useCallback, useRef, useEffect } from "react";

export function useVoice() {
  const [isListening, setIsListening]   = useState(false);
  const [isSpeaking, setIsSpeaking]     = useState(false);
  const [isSupported, setIsSupported]   = useState(false);
  const [transcript, setTranscript]     = useState("");
  const recognitionRef = useRef<any>(null);
  const synthRef       = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setIsSupported(!!SR && !!window.speechSynthesis);
  }, []);

  const startListening = useCallback(
    (onFinal: (text: string) => void, lang = "en-US"): boolean => {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SR) return false;

      // stop any existing
      recognitionRef.current?.stop();

      const rec = new SR();
      rec.continuous      = false;
      rec.interimResults  = true;
      rec.lang            = lang;

      rec.onresult = (e: any) => {
        const t = Array.from(e.results as any[])
          .map((r: any) => r[0].transcript)
          .join("");
        setTranscript(t);
        if (e.results[e.results.length - 1].isFinal) {
          onFinal(t);
          setTranscript("");
        }
      };

      rec.onerror = () => { setIsListening(false); setTranscript(""); };
      rec.onend   = () => { setIsListening(false); };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      return true;
    },
    []
  );

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
    setTranscript("");
  }, []);

  const speak = useCallback((text: string, rate = 1, voice?: SpeechSynthesisVoice) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    // strip markdown code fences for TTS
    const clean = text
      .replace(/```[\s\S]*?```/g, "code block omitted.")
      .replace(/[#*`_~]/g, "")
      .slice(0, 2000);
    const utt = new SpeechSynthesisUtterance(clean);
    utt.rate  = rate;
    utt.pitch = 1;
    if (voice) utt.voice = voice;
    utt.onstart = () => setIsSpeaking(true);
    utt.onend   = () => setIsSpeaking(false);
    utt.onerror = () => setIsSpeaking(false);
    synthRef.current = utt;
    window.speechSynthesis.speak(utt);
  }, []);

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
  }, []);

  const getVoices = useCallback((): SpeechSynthesisVoice[] => {
    return window.speechSynthesis?.getVoices() ?? [];
  }, []);

  return {
    isListening, isSpeaking, isSupported, transcript,
    startListening, stopListening, speak, stopSpeaking, getVoices,
  };
}
