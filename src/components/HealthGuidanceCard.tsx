"use client";

import { useMemo } from "react";
import { Baby, HeartHandshake, Info, ShieldCheck, Users, Wind } from "lucide-react";
import { getAqiBand, getRelevantHealthGroups, type HealthGroupKey } from "@/lib/aq-bands";
import type { HouseholdProfile, Language } from "@/lib/types";

const copy = {
  en: {
    eyebrow: "Health guidance",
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
    eyebrow: "स्वास्थ्य मार्गदर्शन",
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

function GroupIcon({ group }: { group: HealthGroupKey }) {
  const cls = "h-4 w-4 text-[#1f4d3f]";
  if (group === "children") return <Baby className={cls} aria-hidden="true" />;
  if (group === "elderly") return <HeartHandshake className={cls} aria-hidden="true" />;
  if (group === "asthma") return <Wind className={cls} aria-hidden="true" />;
  return <Users className={cls} aria-hidden="true" />;
}

export function HealthGuidanceCard({
  aqi,
  profile,
  language,
  loading = false,
}: {
  aqi: number | null;
  profile: HouseholdProfile;
  language: Language;
  loading?: boolean;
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
      className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf2ee] pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#527d6e]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {t.eyebrow}
          </div>
          <h2 className="mt-1 font-[family-name:var(--display)] text-[18px] font-bold tracking-tight text-[#1a2421]">
            {t.title}
          </h2>
        </div>
        {band && aqi !== null && (
          <span
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-semibold tabular-nums"
            style={{
              color: band.color,
              backgroundColor: band.bgColor,
              borderColor: band.borderColor,
            }}
          >
            US AQI {Math.round(aqi)} · {band.label[language]}
          </span>
        )}
      </div>

      {loading && !band ? (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2" aria-busy="true">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="h-32 animate-pulse rounded-xl bg-[#f1f4f1]" />
          ))}
        </div>
      ) : !band ? (
        <p className="mt-4 rounded-xl bg-[#f7f9f7] px-4 py-3 text-[13px] text-[#64746e]">{t.unavailable}</p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {orderedGroups.map((groupKey) => {
            const isRelevant = relevantGroups.includes(groupKey);
            const g = band.guidance[language][groupKey];
            return (
              <article
                key={groupKey}
                className={`rounded-xl border p-4 transition-colors ${
                  isRelevant
                    ? "border-[#b8d4c6] bg-[#f4f9f6]"
                    : "border-[#eaece9] bg-[#fafbfa]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-[#e4eae5]">
                      <GroupIcon group={groupKey} />
                    </span>
                    <h3 className="font-[family-name:var(--display)] text-[14px] font-bold text-[#1a2421]">
                      {t.groups[groupKey]}
                    </h3>
                  </div>
                  {isRelevant && (
                    <span className="text-[11px] font-semibold text-[#1f4d3f]">
                      {t.relevantTag}
                    </span>
                  )}
                </div>
                <dl className="mt-3 space-y-2 text-[12px] leading-relaxed text-[#465750]">
                  <div>
                    <dt className="font-semibold text-[#1a2421]">{t.outdoor}</dt>
                    <dd className="text-[#566660]">{g.outdoor}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#1a2421]">{t.masks}</dt>
                    <dd className="text-[#566660]">{g.masks}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#1a2421]">{t.windowsPurifier}</dt>
                    <dd className="text-[#566660]">{g.windowsPurifier}</dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      )}

      <p className="mt-4 flex items-start gap-2 border-t border-[#edf2ee] pt-3 text-[11px] text-[#6d7c76]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#527d6e]" aria-hidden="true" />
        <span>{t.disclaimer}</span>
      </p>
    </section>
  );
}
