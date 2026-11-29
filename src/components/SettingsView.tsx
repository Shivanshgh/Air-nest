"use client";

import type { Dispatch, FormEvent, SetStateAction } from "react";
import {
  Bell,
  Check,
  CheckCircle2,
  Crosshair,
  Home,
  Lock,
  LogIn,
  LogOut,
  Plus,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import type { AuthUser, HouseholdProfile, Language } from "@/lib/types";

export type SettingsTab = "profile" | "alerts" | "privacy";

const copy = {
  en: {
    eyebrow: "Preferences & household",
    title: "Your home profile",
    subtitle: "A few household details help tailor action timing and sensitivity guidance.",
    tabProfile: "Household profile",
    tabAlerts: "Air alerts",
    tabPrivacy: "Privacy & data",
    privateBadge: "Private",
    cloudActive: "Cloud Sync Active",
    cloudOptional: "Account Sync (Optional)",
    localOnly: "Local-Only Storage",
    notSignedIn: "Not signed in",
    envNotSet: "Supabase env vars not set",
    signedInDesc: "Your household profile and 7-day actions persist across sessions.",
    signOut: "Sign out",
    signIn: "Sign in",
    createAccount: "Create account",
    newToAirnest: "New to AirNest?",
    haveAccount: "Already have an account?",
    switchToCreate: "Create an account",
    switchToSignIn: "Sign in instead",
    setupHint:
      "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable persistent cloud profiles and live community challenges.",
    cityLabel: "City",
    cityPlaceholder: "e.g. Delhi",
    useLocation: "Use device location",
    houseLabel: "Home type",
    cookingLabel: "Cooking fuel",
    commuteLabel: "Usual commute",
    familyLabel: "Household members",
    familyHint: "Age group and optional breathing sensitivity only",
    addMember: "Add member",
    child: "Child",
    adult: "Adult",
    older: "Older adult",
    asthma: "Asthma / breathing sensitivity",
    removeMember: "Remove member",
    languageLabel: "Language",
    privacyNote: "Your household details stay private and are never shown to community members.",
    cancel: "Cancel",
    save: "Save profile",
    saving: "Saving…",
    editProfile: "Edit profile",
    householdSuffix: "household",
    memberSingular: "member",
    memberPlural: "members",
    alertTitle: "Air quality reminder threshold",
    alertDesc:
      "Show a clear reminder on the Today screen when outdoor US AQI rises above this level. Push notifications are not enabled in this version.",
    alertSelectLabel: "Alert threshold (US AQI)",
    privacyTitle: "Privacy & data handling",
    privacyLocal:
      "Your household preferences and last cached daily plan are stored in browser localStorage for offline access.",
    privacyCloud:
      "When signed in, your household profile and completed actions are stored in your private Supabase rows protected by row-level security.",
    clearBtn: "Clear local device data",
    confirmClearBtn: "Confirm clear local data",
  },
  hi: {
    eyebrow: "प्राथमिकताएं व परिवार",
    title: "आपके घर की जानकारी",
    subtitle: "कुछ जानकारी से समय और सुझाव आपके घर के अनुसार बनते हैं।",
    tabProfile: "परिवार की प्रोफ़ाइल",
    tabAlerts: "वायु अलर्ट",
    tabPrivacy: "गोपनीयता व डेटा",
    privateBadge: "निजी",
    cloudActive: "क्लाउड सिंक सक्रिय",
    cloudOptional: "खाता सिंक (वैकल्पिक)",
    localOnly: "केवल डिवाइस पर स्टोरेज",
    notSignedIn: "साइन इन नहीं है",
    envNotSet: "Supabase सेटिंग्स उपलब्ध नहीं",
    signedInDesc: "आपकी प्रोफ़ाइल और 7-दिन का इतिहास सभी सत्रों में सहेजा रहता है।",
    signOut: "साइन आउट",
    signIn: "साइन इन",
    createAccount: "खाता बनाएँ",
    newToAirnest: "AirNest पर नए हैं?",
    haveAccount: "पहले से खाता है?",
    switchToCreate: "खाता बनाएँ",
    switchToSignIn: "साइन इन करें",
    setupHint:
      "क्लाउड प्रोफ़ाइल और लाइव समुदाय चुनौतियों के लिए NEXT_PUBLIC_SUPABASE_URL और NEXT_PUBLIC_SUPABASE_ANON_KEY जोड़ें।",
    cityLabel: "शहर",
    cityPlaceholder: "जैसे दिल्ली",
    useLocation: "डिवाइस लोकेशन लें",
    houseLabel: "घर का प्रकार",
    cookingLabel: "खाना पकाने का ईंधन",
    commuteLabel: "आम यात्रा",
    familyLabel: "परिवार के सदस्य",
    familyHint: "केवल आयु वर्ग और वैकल्पिक सांस की संवेदनशीलता",
    addMember: "सदस्य जोड़ें",
    child: "बच्चा",
    adult: "वयस्क",
    older: "वरिष्ठ नागरिक",
    asthma: "अस्थमा / सांस की संवेदनशीलता",
    removeMember: "सदस्य हटाएँ",
    languageLabel: "भाषा",
    privacyNote: "आपके घर की जानकारी निजी है और समुदाय में नहीं दिखाई जाती।",
    cancel: "रद्द करें",
    save: "सहेजें",
    saving: "सहेज रहे हैं…",
    editProfile: "जानकारी बदलें",
    householdSuffix: "परिवार",
    memberSingular: "सदस्य",
    memberPlural: "सदस्य",
    alertTitle: "वायु गुणवत्ता चेतावनी सीमा",
    alertDesc:
      "बाहरी US AQI इस मान से अधिक होने पर आज के डैशबोर्ड पर स्पष्ट सूचना दिखाई जाएगी। पुश नोटिफिकेशन इस संस्करण में सक्रिय नहीं हैं।",
    alertSelectLabel: "चेतावनी सीमा (US AQI)",
    privacyTitle: "गोपनीयता व डेटा सुरक्षा",
    privacyLocal: "ऑफ़लाइन उपयोग के लिए आपकी प्राथमिकताएं और अंतिम योजना ब्राउज़र के localStorage में सहेजी जाती हैं।",
    privacyCloud:
      "साइन इन होने पर आपकी प्रोफ़ाइल और पूरे किए गए कदम Supabase की सुरक्षित पंक्तियों में सहेजे जाते हैं।",
    clearBtn: "डिवाइस का स्थानीय डेटा हटाएँ",
    confirmClearBtn: "डेटा हटाने की पुष्टि करें",
  },
};

export function SettingsView({
  profile,
  setProfile,
  settingsTab,
  setSettingsTab,
  editing,
  setEditing,
  editSnapshot,
  setEditSnapshot,
  savingProfile,
  profileSaveError,
  setProfileSaveError,
  locationError,
  setLocationError,
  locationNote,
  setLocationNote,
  savedNotice,
  supabaseConfigured,
  authUser,
  authMode,
  setAuthMode,
  authBusy,
  authError,
  setAuthError,
  authNotice,
  aqiAlertThreshold,
  onChangeAlertThreshold,
  resetConfirm,
  setResetConfirm,
  onAuth,
  onSignOut,
  onSaveProfile,
  onLocate,
  onClearLocalData,
}: {
  profile: HouseholdProfile;
  setProfile: Dispatch<SetStateAction<HouseholdProfile>>;
  settingsTab: SettingsTab;
  setSettingsTab: (tab: SettingsTab) => void;
  editing: boolean;
  setEditing: (v: boolean) => void;
  editSnapshot: HouseholdProfile | null;
  setEditSnapshot: (p: HouseholdProfile | null) => void;
  savingProfile: boolean;
  profileSaveError: string | null;
  setProfileSaveError: (msg: string | null) => void;
  locationError: string | null;
  setLocationError: (msg: string | null) => void;
  locationNote: string | null;
  setLocationNote: (msg: string | null) => void;
  savedNotice: string | null;
  supabaseConfigured: boolean;
  authUser: AuthUser | null;
  authMode: "signin" | "signup";
  setAuthMode: Dispatch<SetStateAction<"signin" | "signup">>;
  authBusy: boolean;
  authError: string | null;
  setAuthError: (msg: string | null) => void;
  authNotice: string | null;
  aqiAlertThreshold: number;
  onChangeAlertThreshold: (next: number) => void;
  resetConfirm: boolean;
  setResetConfirm: (v: boolean) => void;
  onAuth: (e: FormEvent<HTMLFormElement>) => void;
  onSignOut: () => void;
  onSaveProfile: (e: FormEvent<HTMLFormElement>) => void;
  onLocate: () => void;
  onClearLocalData: () => void;
}) {
  const lang: Language = profile.language;
  const t = copy[lang];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-[#527d6e]">{t.eyebrow}</p>
        <h1 className="mt-1 font-[family-name:var(--display)] text-[26px] font-bold tracking-tight text-[#1a2421] sm:text-[30px]">
          {t.title}
        </h1>
        <p className="mt-1 text-[13px] text-[#64746e]">{t.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Sub-navigation */}
        <div className="flex flex-row gap-2 overflow-x-auto lg:col-span-4 lg:flex-col">
          {(
            [
              { id: "profile", label: t.tabProfile, icon: Home },
              { id: "alerts", label: t.tabAlerts, icon: Bell },
              { id: "privacy", label: t.tabPrivacy, icon: Lock },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSettingsTab(id)}
              className={`flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl border px-4 py-2.5 text-left text-[13px] font-semibold transition-colors ${
                settingsTab === id
                  ? "border-[#1f4d3f] bg-[#1f4d3f] text-white"
                  : "border-[#e4eae5] bg-white text-[#465750] hover:bg-[#f7f9f7]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Settings Panel */}
        <section className="rounded-2xl border border-[#e4eae5] bg-white p-5 shadow-2xs sm:p-6 lg:col-span-8">
          {settingsTab === "profile" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf2ee] pb-4">
                <div>
                  <h2 className="font-[family-name:var(--display)] text-[18px] font-bold text-[#1a2421]">
                    {t.title}
                  </h2>
                  <p className="mt-1 text-[12px] text-[#64746e]">
                    {supabaseConfigured
                      ? authUser
                        ? `Signed in as ${authUser.email}.`
                        : "Sign in below to sync to your account, or save locally on this device."
                      : "Server storage is not configured. Changes save locally on this device."}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg border border-[#d6e3dc] bg-[#eff5f1] px-2.5 py-1 text-[11px] font-semibold text-[#1f4d3f]">
                  <Shield className="h-3 w-3" aria-hidden="true" />
                  {t.privateBadge}
                </span>
              </div>

              {/* Optional Cloud Sync Auth Box */}
              <div className="rounded-xl border border-[#e4eae5] bg-[#f8faf8] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-[13px] font-semibold text-[#1a2421]">
                    {supabaseConfigured ? (authUser ? t.cloudActive : t.cloudOptional) : t.localOnly}
                  </strong>
                  <span className="text-[11px] font-medium text-[#527d6e]">
                    {supabaseConfigured ? (authUser ? authUser.email : t.notSignedIn) : t.envNotSet}
                  </span>
                </div>

                {supabaseConfigured ? (
                  authUser ? (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[12px] text-[#52625c]">{t.signedInDesc}</span>
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#dbe4dd] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#1f4d3f] hover:bg-[#eff5f1]"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.signOut}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      <form className="grid grid-cols-1 gap-2 sm:grid-cols-3" onSubmit={onAuth}>
                        <input
                          name="email"
                          type="email"
                          placeholder="you@example.com"
                          required
                          className="h-10 rounded-xl border border-[#dfe6e0] bg-white px-3 text-[13px] text-[#1a2421] focus:border-[#1f4d3f] focus:outline-none"
                        />
                        <input
                          name="password"
                          type="password"
                          placeholder="Password (min 6 chars)"
                          required
                          minLength={6}
                          className="h-10 rounded-xl border border-[#dfe6e0] bg-white px-3 text-[13px] text-[#1a2421] focus:border-[#1f4d3f] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={authBusy}
                          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#1f4d3f] px-4 text-[12px] font-semibold text-white hover:bg-[#163a2f] disabled:opacity-60"
                        >
                          <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                          {authBusy ? "…" : authMode === "signin" ? t.signIn : t.createAccount}
                        </button>
                      </form>
                      <div className="flex items-center gap-2 text-[11px] text-[#64746e]">
                        <span>{authMode === "signin" ? t.newToAirnest : t.haveAccount}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode((m) => (m === "signin" ? "signup" : "signin"));
                            setAuthError(null);
                          }}
                          className="font-semibold text-[#1f4d3f] hover:underline"
                        >
                          {authMode === "signin" ? t.switchToCreate : t.switchToSignIn}
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                  <p className="mt-2 text-[11px] text-[#64746e]">{t.setupHint}</p>
                )}

                {authError && (
                  <p role="alert" className="mt-2.5 text-[12px] font-medium text-[#8d4935]">
                    {authError}
                  </p>
                )}
                {authNotice && <p className="mt-2.5 text-[12px] font-medium text-[#1f4d3f]">{authNotice}</p>}
              </div>

              {/* Profile Form or Summary */}
              {editing ? (
                <form onSubmit={onSaveProfile} className="space-y-4">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#1a2421]" htmlFor="settings-city">
                      {t.cityLabel}
                    </label>
                    <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                      <input
                        id="settings-city"
                        name="city"
                        key={profile.city}
                        defaultValue={profile.city}
                        placeholder={t.cityPlaceholder}
                        required
                        className="h-11 flex-1 rounded-xl border border-[#dfe6e0] bg-[#f8faf8] px-3.5 text-[13px] text-[#1a2421] focus:border-[#1f4d3f] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={onLocate}
                        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#d6e3dc] bg-[#eff5f1] px-4 text-[12px] font-semibold text-[#1f4d3f] hover:bg-[#e3eee8]"
                      >
                        <Crosshair className="h-4 w-4" aria-hidden="true" />
                        {t.useLocation}
                      </button>
                    </div>
                    {locationError && (
                      <p role="alert" className="mt-1.5 text-[12px] text-[#8d4935]">
                        {locationError}
                      </p>
                    )}
                    {locationNote && <p className="mt-1.5 text-[12px] text-[#1f4d3f]">{locationNote}</p>}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-[12px] font-semibold text-[#1a2421]">
                      {t.houseLabel}
                      <select
                        name="house"
                        key={profile.houseType}
                        defaultValue={profile.houseType}
                        className="mt-1.5 h-11 w-full rounded-xl border border-[#dfe6e0] bg-[#f8faf8] px-3 text-[13px] font-normal text-[#1a2421] focus:border-[#1f4d3f] focus:bg-white focus:outline-none"
                      >
                        <option value="apartment">Apartment</option>
                        <option value="independent">Independent home</option>
                        <option value="shared">Shared housing</option>
                      </select>
                    </label>

                    <label className="block text-[12px] font-semibold text-[#1a2421]">
                      {t.cookingLabel}
                      <select
                        name="fuel"
                        key={profile.cookingFuel}
                        defaultValue={profile.cookingFuel}
                        className="mt-1.5 h-11 w-full rounded-xl border border-[#dfe6e0] bg-[#f8faf8] px-3 text-[13px] font-normal text-[#1a2421] focus:border-[#1f4d3f] focus:bg-white focus:outline-none"
                      >
                        <option value="lpg">LPG</option>
                        <option value="induction">Induction</option>
                        <option value="biomass">Biomass</option>
                        <option value="other">Other</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-[12px] font-semibold text-[#1a2421]">
                      {t.commuteLabel}
                      <select
                        name="commute"
                        key={profile.commuteMode}
                        defaultValue={profile.commuteMode}
                        className="mt-1.5 h-11 w-full rounded-xl border border-[#dfe6e0] bg-[#f8faf8] px-3 text-[13px] font-normal text-[#1a2421] focus:border-[#1f4d3f] focus:bg-white focus:outline-none"
                      >
                        <option value="metro">Metro</option>
                        <option value="bus">Bus</option>
                        <option value="car">Car</option>
                        <option value="walk">Walk / cycle</option>
                        <option value="mixed">Mixed</option>
                      </select>
                    </label>

                    <label className="block text-[12px] font-semibold text-[#1a2421]">
                      {t.languageLabel}
                      <select
                        name="language"
                        key={profile.language}
                        defaultValue={profile.language}
                        className="mt-1.5 h-11 w-full rounded-xl border border-[#dfe6e0] bg-[#f8faf8] px-3 text-[13px] font-normal text-[#1a2421] focus:border-[#1f4d3f] focus:bg-white focus:outline-none"
                      >
                        <option value="en">English</option>
                        <option value="hi">हिन्दी</option>
                      </select>
                    </label>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <strong className="block text-[13px] font-semibold text-[#1a2421]">{t.familyLabel}</strong>
                        <span className="text-[11px] text-[#64746e]">{t.familyHint}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (profile.members.length >= 8) return;
                          setProfile((p) => ({
                            ...p,
                            members: [
                              ...p.members,
                              { id: `member-${Date.now()}-${p.members.length}`, ageGroup: "adult", vulnerabilities: [] },
                            ],
                          }));
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#d6e3dc] bg-[#eff5f1] px-3 py-1.5 text-[12px] font-semibold text-[#1f4d3f] hover:bg-[#e3eee8]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.addMember}
                      </button>
                    </div>

                    <div className="space-y-2">
                      {profile.members.map((member, i) => (
                        <div
                          key={member.id}
                          className="flex flex-wrap items-center gap-3 rounded-xl border border-[#e4eae5] bg-[#f8faf8] p-3"
                        >
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[12px] font-bold text-[#1f4d3f] border border-[#e4eae5]">
                            {i + 1}
                          </span>
                          <select
                            name={`age-${member.id}`}
                            defaultValue={member.ageGroup}
                            className="h-9 rounded-lg border border-[#dfe6e0] bg-white px-2.5 text-[12px] text-[#1a2421]"
                          >
                            <option value="child">{t.child}</option>
                            <option value="adult">{t.adult}</option>
                            <option value="older_adult">{t.older}</option>
                          </select>
                          <label className="flex flex-1 items-center gap-2 text-[12px] text-[#33433d]">
                            <input
                              type="checkbox"
                              name={`asthma-${member.id}`}
                              defaultChecked={member.vulnerabilities.includes("asthma")}
                              className="h-4 w-4 rounded accent-[#1f4d3f]"
                            />
                            <span>{t.asthma}</span>
                          </label>
                          <button
                            type="button"
                            aria-label={t.removeMember}
                            onClick={() => {
                              if (profile.members.length > 1) {
                                setProfile((p) => ({
                                  ...p,
                                  members: p.members.filter((m) => m.id !== member.id),
                                }));
                              }
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#64746e] hover:bg-white hover:text-[#8d4935]"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <p className="flex items-center gap-2 text-[12px] text-[#64746e]">
                    <Shield className="h-3.5 w-3.5 shrink-0 text-[#527d6e]" aria-hidden="true" />
                    <span>{t.privacyNote}</span>
                  </p>

                  {profileSaveError && (
                    <p role="alert" className="text-[12px] font-medium text-[#8d4935]">
                      {profileSaveError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#edf2ee] pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        if (editSnapshot) setProfile(editSnapshot);
                        setEditSnapshot(null);
                        setLocationError(null);
                        setLocationNote(null);
                        setProfileSaveError(null);
                        setEditing(false);
                      }}
                      className="min-h-[42px] rounded-xl border border-[#dfe6e0] bg-white px-4 py-2 text-[12px] font-semibold text-[#52625c] hover:bg-[#f6f8f6]"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#1f4d3f] px-5 py-2 text-[12px] font-semibold text-white hover:bg-[#163a2f] disabled:opacity-60"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      {savingProfile ? t.saving : t.save}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#d6e3dc] bg-[#f4f8f5] p-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#1f4d3f] border border-[#dce6df]">
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-[family-name:var(--display)] text-[16px] font-bold text-[#1a2421]">
                        {profile.city} {t.householdSuffix}
                      </h3>
                      <p className="mt-0.5 text-[12px] text-[#465750]">
                        {profile.houseType} · {profile.cookingFuel} · {profile.commuteMode}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#527d6e]">
                        {profile.members.length}{" "}
                        {profile.members.length === 1 ? t.memberSingular : t.memberPlural}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditSnapshot(profile);
                      setEditing(true);
                    }}
                    className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-xl bg-[#1f4d3f] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#163a2f]"
                  >
                    {t.editProfile}
                  </button>
                </div>
              )}
            </div>
          )}

          {settingsTab === "alerts" && (
            <div className="space-y-4">
              <div className="border-b border-[#edf2ee] pb-4">
                <h2 className="font-[family-name:var(--display)] text-[18px] font-bold text-[#1a2421]">
                  {t.alertTitle}
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-[#64746e]">{t.alertDesc}</p>
              </div>
              <label className="block max-w-xs text-[12px] font-semibold text-[#1a2421]">
                {t.alertSelectLabel}
                <select
                  value={aqiAlertThreshold}
                  onChange={(e) => onChangeAlertThreshold(Number(e.target.value))}
                  className="mt-2 h-11 w-full rounded-xl border border-[#dfe6e0] bg-[#f8faf8] px-3 text-[13px] font-normal text-[#1a2421] focus:border-[#1f4d3f] focus:bg-white focus:outline-none"
                >
                  <option value={100}>100 · Moderate / Sensitive</option>
                  <option value={150}>150 · Unhealthy</option>
                  <option value={200}>200 · Very Unhealthy</option>
                  <option value={500}>Off</option>
                </select>
              </label>
            </div>
          )}

          {settingsTab === "privacy" && (
            <div className="space-y-4">
              <div className="border-b border-[#edf2ee] pb-4">
                <h2 className="font-[family-name:var(--display)] text-[18px] font-bold text-[#1a2421]">
                  {t.privacyTitle}
                </h2>
                <p className="mt-1 text-[13px] text-[#64746e]">{t.privacyNote}</p>
              </div>

              <div className="space-y-2.5 text-[13px] leading-relaxed text-[#465750]">
                <p className="rounded-xl border border-[#eaece9] bg-[#f8faf8] p-3.5">{t.privacyLocal}</p>
                <p className="rounded-xl border border-[#eaece9] bg-[#f8faf8] p-3.5">{t.privacyCloud}</p>
              </div>

              <div className="pt-2">
                {!resetConfirm ? (
                  <button
                    type="button"
                    onClick={() => setResetConfirm(true)}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#e7c7b9] bg-[#fdf6f3] px-4 py-2 text-[12px] font-semibold text-[#8d4935] hover:bg-[#fae9e2]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    {t.clearBtn}
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onClearLocalData}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#a63a2b] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#8d3023]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {t.confirmClearBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setResetConfirm(false)}
                      className="min-h-[42px] rounded-xl border border-[#dfe6e0] bg-white px-4 py-2 text-[12px] font-semibold text-[#52625c] hover:bg-[#f6f8f6]"
                    >
                      {t.cancel}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {savedNotice && (
            <div
              role="status"
              className="mt-4 flex items-center gap-2 rounded-xl border border-[#cbe0d4] bg-[#eef5f1] px-4 py-3 text-[12px] font-semibold text-[#1f4d3f]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{savedNotice}</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
