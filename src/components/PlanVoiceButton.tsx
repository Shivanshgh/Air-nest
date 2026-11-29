"use client";

import { useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import type { ActionRecommendation, Language } from "@/lib/types";

const copy = {
  en: {
    listen: "Listen to plan",
    stop: "Stop audio",
    unsupported: "Read-aloud is not supported in this browser.",
    empty: "Generate a daily plan first to listen.",
    intro: (city: string, aqi: number | null) =>
      aqi !== null
        ? `Today's AirNest plan for ${city}. Current US AQI is ${Math.round(aqi)}.`
        : `Today's AirNest plan for ${city}.`,
    periods: {
      morning: "Morning",
      afternoon: "Afternoon",
      evening: "Evening",
    },
    completedSuffix: "Already completed.",
  },
  hi: {
    listen: "योजना सुनें",
    stop: "ऑडियो रोकें",
    unsupported: "इस ब्राउज़र में बोलकर सुनाने की सुविधा उपलब्ध नहीं है।",
    empty: "सुनने के लिए पहले आज की योजना लोड होने दें।",
    intro: (city: string, aqi: number | null) =>
      aqi !== null
        ? `${city} के लिए आज की AirNest योजना। वर्तमान US AQI ${Math.round(aqi)} है।`
        : `${city} के लिए आज की AirNest योजना।`,
    periods: {
      morning: "सुबह",
      afternoon: "दोपहर",
      evening: "शाम",
    },
    completedSuffix: "पहले ही पूरा हो चुका है।",
  },
};

export function PlanVoiceButton({
  city,
  aqi,
  actions,
  language,
}: {
  city: string;
  aqi: number | null;
  actions: ActionRecommendation[];
  language: Language;
}) {
  const t = copy[language];
  const [mounted, setMounted] = useState(false);
  const [supported, setSupported] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const hasSpeech =
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined";
    setSupported(hasSpeech);
    return () => {
      if (hasSpeech) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore cleanup failure.
        }
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancellation error.
      }
    }
    setSpeaking(false);
    setNotice(null);
  }, [language, city, actions]);

  function handleToggle() {
    setNotice(null);
    if (!supported || typeof window === "undefined" || !("speechSynthesis" in window)) {
      setNotice(t.unsupported);
      return;
    }
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    if (actions.length === 0) {
      setNotice(t.empty);
      return;
    }

    const lines = [
      t.intro(city, aqi),
      ...actions.map(
        (a) =>
          `${t.periods[a.period]}: ${a.title}. ${a.instruction}${a.completed ? ` ${t.completedSuffix}` : ""}`
      ),
    ];

    try {
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(lines.join(" "));
      utterance.lang = language === "hi" ? "hi-IN" : "en-IN";
      const voices = synth.getVoices();
      const preferredPrefix = language === "hi" ? "hi" : "en";
      const match =
        voices.find((v) => v.lang.toLowerCase().startsWith(`${preferredPrefix}-in`)) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(preferredPrefix));
      if (match) utterance.voice = match;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => {
        setSpeaking(false);
        setNotice(t.unsupported);
      };
      setSpeaking(true);
      synth.speak(utterance);
    } catch {
      setSpeaking(false);
      setNotice(t.unsupported);
    }
  }

  if (!mounted) return null;

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={speaking}
        disabled={actions.length === 0 && supported}
        className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-[12px] font-semibold transition-colors ${
          speaking
            ? "border-[#1f4d3f] bg-[#1f4d3f] text-white"
            : "border-[#dbe4dd] bg-white text-[#1f4d3f] hover:bg-[#f2f6f3]"
        } disabled:opacity-50`}
      >
        {speaking ? (
          <Square className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {speaking ? t.stop : t.listen}
      </button>
      {notice && (
        <span role="status" className="text-[11px] text-[#7c6639]">
          {notice}
        </span>
      )}
    </div>
  );
}
