"use client";

import { useMemo } from "react";
import { getAqiBand, getRelevantHealthGroups, type HealthGroupKey } from "@/lib/aq-bands";
import type { HouseholdProfile, Language } from "@/lib/types";

const copy = {
  en: {
    eyebrow: "AQI HEALTH GUIDANCE",
    title: "What today's air means for your household",
    unavailable: "Guidance is unavailable because live US AQI could not be fetched.",
    relevantTag: "In your household",
    outdoor: "Outdoor activity",
    masks: "Masks",
    windowsPurifier: "Windows & purifier",
    disclaimer: "Informational guidance based on US AQI bands — not medical advice. Follow your doctor's care plan.",
    groups: {
      children: "Children",
      elderly: "Older adults",
      asthma: "Asthma & respiratory",
      everyone: "Everyone else",
    },
  },
  hi: {
    eyebrow: "AQI स्वास्थ्य मार्गदर्शन",
    title: "आज की हवा आपके परिवार के लिए क्या कहती है",
    unavailable: "लाइव US AQI उपलब्ध न होने के कारण मार्गदर्शन अभी नहीं दिखाया जा सकता।",
    relevantTag: "आपके परिवार से संबंधित",
    outdoor: "बाहरी गतिविधि",
    masks: "मास्क",
    windowsPurifier: "खिड़कियाँ व प्यूरीफायर",
    disclaimer: "यह US AQI श्रेणियों पर आधारित सामान्य जानकारी है — चिकित्सा सलाह नहीं। अपने डॉक्टर की सलाह का पालन करें।",
    groups: {
      children: "बच्चे",
      elderly: "वरिष्ठ नागरिक",
      asthma: "अस्थमा व सांस की समस्या",
      everyone: "बाकी सभी",
    },
  },
};

const ORDER: HealthGroupKey[] = ["children", "elderly", "asthma", "everyone"];

export function HealthGuidanceCard({
  aqi,
  profile,
  language,
}: {
  aqi: number | null;
  profile: HouseholdProfile;
  language: Language;
}) {
  const t = copy[language];
  const band = getAqiBand(aqi);
  const relevantGroups = useMemo(() => getRelevantHealthGroups(profile), [profile]);

  const orderedGroups = useMemo(() => {
    const relSet = new Set(relevantGroups);
    return [...ORDER].sort((a, b) => Number(relSet.has(b)) - Number(relSet.has(a)));
  }, [relevantGroups]);

  return (
    <section
      aria-label={t.eyebrow}
      className="mt-4 rounded-xl border border-[#e7ece8] bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eff2ef] pb-3">
        <div>
          <div className="text-[9px] font-bold tracking-[1.28px] text-[#9aa8a1]">{t.eyebrow}</div>
          <h2 className="mt-1 font-[family-name:var(--display)] text-[16px] font-bold tracking-tight text-[#25312e]">
            {t.title}
          </h2>
        </div>
        {band && aqi !== null && (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold"
            style={{
              color: band.color,
              backgroundColor: band.bgColor,
              borderColor: band.borderColor,
            }}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: band.color }} aria-hidden="true" />
            US AQI {Math.round(aqi)} · {band.label[language]}
          </span>
        )}
      </div>

      {!band ? (
        <p className="mt-3 text-[11px] text-[#7e8b85]">{t.unavailable}</p>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {orderedGroups.map((groupKey) => {
            const isRelevant = relevantGroups.includes(groupKey);
            const g = band.guidance[language][groupKey];
            return (
              <article
                key={groupKey}
                className={`rounded-lg border p-3 ${
                  isRelevant ? "border-[#b9d6c9] bg-[#f4f9f6]" : "border-[#edf1ed] bg-[#fafbfa]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-[family-name:var(--display)] text-[12px] font-bold text-[#202c2a]">
                    {t.groups[groupKey]}
                  </h3>
                  {isRelevant && (
                    <span className="rounded-full bg-[#e0efe8] px-2 py-0.5 text-[9px] font-bold text-[#286357]">
                      {t.relevantTag}
                    </span>
                  )}
                </div>
                <dl className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-[#4f5e58]">
                  <div>
                    <dt className="font-bold text-[#2f453e]">{t.outdoor}:</dt>
                    <dd>{g.outdoor}</dd>
                  </div>
                  <div>
                    <dt className="font-bold text-[#2f453e]">{t.masks}:</dt>
                    <dd>{g.masks}</dd>
                  </div>
                  <div>
                    <dt className="font-bold text-[#2f453e]">{t.windowsPurifier}:</dt>
                    <dd>{g.windowsPurifier}</dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      )}

      <p className="mt-3 border-t border-[#eff2ef] pt-2.5 text-[9px] text-[#89958f]">
        ⓘ {t.disclaimer}
      </p>
    </section>
  );
}
