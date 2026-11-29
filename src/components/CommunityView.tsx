"use client";

import { ArrowRight, Award, CheckCircle2, Info, Leaf, Shield, Users } from "lucide-react";
import type { ActionRecommendation, CommunityStats, Language } from "@/lib/types";

const copy = {
  en: {
    eyebrow: "Shared habit, private details",
    title: "Community",
    subtitle: "Collective progress appears only when anonymous, server-verified aggregates are available.",
    privateBadge: "Private by design",
    challengeEyebrow: "Collective challenge",
    noChallenge: "No active community challenge connected",
    liveChallengeDesc: "Live anonymous totals aggregated from verified household actions.",
    unavailableChallengeDesc: "Connect Supabase and apply community.sql to enable live challenges.",
    joinChallenge: "Join challenge",
    joinedChallenge: "Joined challenge",
    contributeAction: "Contribute today's CO₂ action",
    contributedToday: "Contributed today",
    signInPrompt: "Sign in in Settings to join and contribute",
    participantsLabel: "Households taking part",
    participantsSub: "Anonymous aggregate count",
    savedLabel: "Collective CO₂ avoided",
    savedSub: "Server-verified aggregate, when available",
    actionsLabel: "Community actions logged",
    actionsSubJoined: "Your household is participating",
    actionsSubDefault: "No personal details shared",
    comparisonTitle: "Collective impact context",
    comparisonSub: "Comparing your verified savings with anonymous community aggregates",
    yourContribution: "Your logged CO₂ savings",
    communityTotal: "Community CO₂ total",
    avgPerHousehold: "Average per participating household",
    comparisonUnavailable: "Connect live community totals to compare collective progress.",
    noStats: "Community figures aren't connected yet.",
    privacyTitle: "Your family stays yours.",
    privacyBody:
      "Your household details stay private and are never shown to community members. No member ages, health notes, or personal addresses ever appear here.",
  },
  hi: {
    eyebrow: "साझा आदत, निजी जानकारी",
    title: "समुदाय",
    subtitle: "सामुदायिक प्रगति केवल तभी दिखती है जब अनाम और सर्वर-सत्यापित कुल आँकड़े उपलब्ध हों।",
    privateBadge: "डिफ़ॉल्ट रूप से निजी",
    challengeEyebrow: "साझा चुनौती",
    noChallenge: "अभी कोई सक्रिय सामुदायिक चुनौती नहीं जुड़ी है",
    liveChallengeDesc: "सत्यापित घरेलू कदमों से प्राप्त लाइव अनाम कुल आँकड़े।",
    unavailableChallengeDesc: "लाइव चुनौतियाँ शुरू करने के लिए Supabase जोड़ें और community.sql लागू करें।",
    joinChallenge: "चुनौती से जुड़ें",
    joinedChallenge: "चुनौती में शामिल",
    contributeAction: "आज का CO₂ कदम जोड़ें",
    contributedToday: "आज जोड़ा गया",
    signInPrompt: "जुड़ने और योगदान के लिए सेटिंग्स में साइन इन करें",
    participantsLabel: "भाग लेने वाले घर",
    participantsSub: "केवल अनाम कुल संख्या",
    savedLabel: "कुल CO₂ बचत",
    savedSub: "उपलब्ध होने पर सर्वर-सत्यापित आँकड़े",
    actionsLabel: "दर्ज सामुदायिक कदम",
    actionsSubJoined: "आपका परिवार इस चुनौती में शामिल है",
    actionsSubDefault: "कोई व्यक्तिगत जानकारी साझा नहीं",
    comparisonTitle: "साझा प्रभाव का संदर्भ",
    comparisonSub: "आपकी सत्यापित बचत और अनाम सामुदायिक कुल आँकड़ों की तुलना",
    yourContribution: "आपकी दर्ज CO₂ बचत",
    communityTotal: "सामुदायिक कुल CO₂ बचत",
    avgPerHousehold: "प्रति सहभागी घर औसत",
    comparisonUnavailable: "साझा प्रगति देखने के लिए लाइव सामुदायिक आँकड़े कनेक्ट करें।",
    noStats: "समुदाय के आँकड़े अभी जुड़े नहीं हैं।",
    privacyTitle: "आपके परिवार की जानकारी निजी रहती है।",
    privacyBody:
      "आपके घर का विवरण पूरी तरह निजी है और समुदाय में कभी नहीं दिखाया जाता। यहाँ किसी सदस्य की उम्र, स्वास्थ्य नोट्स या पता साझा नहीं होता।",
  },
};

export function CommunityView({
  language,
  community,
  accessToken,
  communityBusy,
  communityFeedback,
  co2EligibleCompletedAction,
  weeklyCo2Total,
  onCommunityAction,
  onGoToAuth,
}: {
  language: Language;
  community: CommunityStats | null;
  accessToken: string | null;
  communityBusy: boolean;
  communityFeedback: { text: string; isError?: boolean } | null;
  co2EligibleCompletedAction: ActionRecommendation | undefined;
  weeklyCo2Total: number;
  onCommunityAction: (actionType: "join" | "complete_action", actionId?: string) => void;
  onGoToAuth: () => void;
}) {
  const t = copy[language];
  const isLive = community?.source === "live";
  const alreadyContributed = Boolean(
    co2EligibleCompletedAction && community?.contributedActionIds?.includes(co2EligibleCompletedAction.id)
  );

  const avgPerHousehold =
    isLive &&
    community?.co2SavedKg != null &&
    community?.participantCount != null &&
    community.participantCount > 0
      ? community.co2SavedKg / community.participantCount
      : null;

  const progressReference =
    isLive && community?.co2SavedKg != null && community.co2SavedKg > 0
      ? Math.max(community.co2SavedKg, weeklyCo2Total, 10)
      : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-[#527d6e]">{t.eyebrow}</p>
          <h1 className="mt-1 font-[family-name:var(--display)] text-[26px] font-bold tracking-tight text-[#1a2421] sm:text-[30px]">
            {t.title}
          </h1>
          <p className="mt-1 text-[13px] text-[#64746e]">{t.subtitle}</p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#d6e3dc] bg-[#eff5f1] px-3.5 py-2 text-[12px] font-semibold text-[#1f4d3f]">
          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
          {t.privateBadge}
        </span>
      </div>

      {/* Active Challenge Banner */}
      <section className="rounded-2xl border border-[#2a5c4c] bg-[#1f4d3f] p-5 text-white shadow-2xs sm:p-6">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#b7d6c8]">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              {community?.name ? community.name : t.challengeEyebrow}
            </div>
            <h2 className="mt-1.5 font-[family-name:var(--display)] text-[20px] font-bold leading-snug text-white sm:text-[22px]">
              {community?.challenge || t.noChallenge}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#d7e8df]">
              {isLive ? t.liveChallengeDesc : community?.message || t.unavailableChallengeDesc}
            </p>

            {isLive && community?.id && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {accessToken ? (
                  <>
                    <button
                      type="button"
                      disabled={communityBusy || community.joined}
                      onClick={() => onCommunityAction("join")}
                      className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-[12px] font-semibold transition-colors ${
                        community.joined
                          ? "border border-[#7aa895] bg-[#2a5e4e] text-[#e8f4ee]"
                          : "bg-white text-[#1f4d3f] hover:bg-[#eef5f1]"
                      }`}
                    >
                      {community.joined && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                      {community.joined ? t.joinedChallenge : t.joinChallenge}
                    </button>

                    {community.joined && co2EligibleCompletedAction && (
                      <button
                        type="button"
                        disabled={communityBusy || alreadyContributed}
                        onClick={() => onCommunityAction("complete_action", co2EligibleCompletedAction.id)}
                        className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-[12px] font-semibold transition-colors ${
                          alreadyContributed
                            ? "border-[#7aa895] bg-[#2a5e4e] text-[#e8f4ee]"
                            : "border-white/30 bg-[#163a2f] text-white hover:bg-[#112e25]"
                        }`}
                      >
                        {alreadyContributed && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                        {alreadyContributed
                          ? t.contributedToday
                          : `${t.contributeAction} (+${co2EligibleCompletedAction.impact.co2SavedKg} kg)`}
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={onGoToAuth}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-4 py-2 text-[12px] font-semibold text-[#1f4d3f] transition-colors hover:bg-[#eef5f1]"
                  >
                    {t.signInPrompt}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {communityFeedback && (
        <div
          role={communityFeedback.isError ? "alert" : "status"}
          className={`rounded-2xl border px-4 py-3 text-[13px] font-medium ${
            communityFeedback.isError
              ? "border-[#f0d9cf] bg-[#fdf6f3] text-[#8d4935]"
              : "border-[#cbe0d4] bg-[#eef5f1] text-[#1f4d3f]"
          }`}
        >
          {communityFeedback.text}
        </div>
      )}

      {/* Collective Metrics */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-[12px] font-medium text-[#64746e]">
            <span>{t.participantsLabel}</span>
            <Users className="h-4 w-4 text-[#1f4d3f]" aria-hidden="true" />
          </div>
          <div className="mt-3 font-[family-name:var(--display)] text-[30px] font-extrabold tracking-tight tabular-nums text-[#1a2421]">
            {community?.participantCount ?? "—"}
          </div>
          <p className="mt-1.5 text-[12px] text-[#64746e]">{t.participantsSub}</p>
        </article>

        <article className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-[12px] font-medium text-[#64746e]">
            <span>{t.savedLabel}</span>
            <Leaf className="h-4 w-4 text-[#527d6e]" aria-hidden="true" />
          </div>
          <div className="mt-3 font-[family-name:var(--display)] text-[30px] font-extrabold tracking-tight tabular-nums text-[#1a2421]">
            {community?.co2SavedKg != null ? `~${community.co2SavedKg.toFixed(1)}` : "—"}
            <span className="ml-1.5 text-[13px] font-medium text-[#64746e]">kg</span>
          </div>
          <p className="mt-1.5 text-[12px] text-[#64746e]">{t.savedSub}</p>
        </article>

        <article className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-[12px] font-medium text-[#64746e]">
            <span>{t.actionsLabel}</span>
            <CheckCircle2 className="h-4 w-4 text-[#3b7ca6]" aria-hidden="true" />
          </div>
          <div className="mt-3 font-[family-name:var(--display)] text-[30px] font-extrabold tracking-tight tabular-nums text-[#1a2421]">
            {community?.actionCount ?? "—"}
          </div>
          <p className="mt-1.5 text-[12px] text-[#64746e]">
            {community?.joined ? t.actionsSubJoined : t.actionsSubDefault}
          </p>
        </article>
      </div>

      {/* Collective Progress Visualization */}
      <section className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6">
        <div className="border-b border-[#edf2ee] pb-4">
          <h2 className="font-[family-name:var(--display)] text-[17px] font-bold text-[#1a2421]">
            {t.comparisonTitle}
          </h2>
          <p className="mt-0.5 text-[12px] text-[#64746e]">{t.comparisonSub}</p>
        </div>

        {!isLive || community?.co2SavedKg == null ? (
          <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-[#f7f9f7] px-4 py-3.5 text-[12px] text-[#64746e]">
            <Info className="h-4 w-4 shrink-0 text-[#527d6e]" aria-hidden="true" />
            <span>{community?.message || t.comparisonUnavailable}</span>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div>
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[#33433d]">{t.communityTotal}</span>
                <strong className="font-semibold tabular-nums text-[#1a2421]">
                  {community.co2SavedKg.toFixed(1)} kg CO₂
                </strong>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#edf2ee]">
                <div
                  className="h-full rounded-full bg-[#1f4d3f]"
                  style={{
                    width: `${progressReference ? Math.min(100, Math.round((community.co2SavedKg / progressReference) * 100)) : 0}%`,
                  }}
                />
              </div>
            </div>

            {avgPerHousehold != null && (
              <div>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#33433d]">{t.avgPerHousehold}</span>
                  <strong className="font-semibold tabular-nums text-[#1a2421]">
                    {avgPerHousehold.toFixed(2)} kg CO₂
                  </strong>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#edf2ee]">
                  <div
                    className="h-full rounded-full bg-[#527d6e]"
                    style={{
                      width: `${progressReference ? Math.min(100, Math.max(4, Math.round((avgPerHousehold / progressReference) * 100))) : 0}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[#33433d]">{t.yourContribution}</span>
                <strong className="font-semibold tabular-nums text-[#3b7ca6]">
                  {weeklyCo2Total.toFixed(1)} kg CO₂
                </strong>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#edf2ee]">
                <div
                  className="h-full rounded-full bg-[#3b7ca6]"
                  style={{
                    width: `${
                      progressReference && weeklyCo2Total > 0
                        ? Math.min(100, Math.max(4, Math.round((weeklyCo2Total / progressReference) * 100)))
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Privacy Guarantee */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#d6e3dc] bg-[#f4f8f5] p-4 sm:p-5">
        <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#1f4d3f]" aria-hidden="true" />
        <div>
          <h3 className="font-[family-name:var(--display)] text-[14px] font-bold text-[#1a2421]">
            {t.privacyTitle}
          </h3>
          <p className="mt-1 text-[12px] leading-relaxed text-[#465750]">{t.privacyBody}</p>
        </div>
      </div>
    </div>
  );
}
