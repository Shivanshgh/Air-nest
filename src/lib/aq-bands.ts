import type { HouseholdProfile, Language } from "@/lib/types";

export type HealthGroupKey = "children" | "elderly" | "asthma" | "everyone";

export interface GroupGuidance {
  outdoor: string;
  masks: string;
  windowsPurifier: string;
}

export interface AqiBandConfig {
  id: "good" | "moderate" | "sensitive" | "unhealthy" | "very_unhealthy" | "hazardous";
  min: number;
  max: number;
  color: string;
  bgColor: string;
  borderColor: string;
  label: Record<Language, string>;
  guidance: Record<Language, Record<HealthGroupKey, GroupGuidance>>;
}

export const AQI_BANDS: readonly AqiBandConfig[] = [
  {
    id: "good",
    min: 0,
    max: 50,
    color: "#2d7a5e",
    bgColor: "#e8f3ee",
    borderColor: "#cde4d9",
    label: { en: "Good", hi: "अच्छा" },
    guidance: {
      en: {
        children: {
          outdoor: "Normal outdoor play and school sports are suitable.",
          masks: "No mask needed for outdoor air quality.",
          windowsPurifier: "Natural ventilation is fine; keep rooms aired out.",
        },
        elderly: {
          outdoor: "Usual outdoor walks and errands are fine.",
          masks: "No mask needed for air particles.",
          windowsPurifier: "Open windows for fresh airflow; purifier not required.",
        },
        asthma: {
          outdoor: "Normal activity; keep your usual rescue inhaler on hand.",
          masks: "Not needed at this AQI level.",
          windowsPurifier: "Ventilate normally unless local smoke or dust is visible.",
        },
        everyone: {
          outdoor: "Ideal conditions for normal outdoor activity and exercise.",
          masks: "Not required.",
          windowsPurifier: "Open windows to refresh indoor air.",
        },
      },
      hi: {
        children: {
          outdoor: "सामान्य बाहरी खेल और स्कूल गतिविधियाँ उपयुक्त हैं।",
          masks: "हवा के कणों से बचाव के लिए मास्क की ज़रूरत नहीं।",
          windowsPurifier: "खिड़कियाँ खोलकर ताज़ा हवा आने दें।",
        },
        elderly: {
          outdoor: "नियमित सुबह-शाम की सैर सामान्य रूप से की जा सकती है।",
          masks: "मास्क की आवश्यकता नहीं है।",
          windowsPurifier: "प्राकृतिक वेंटिलेशन रखें; प्यूरीफायर की ज़रूरत नहीं।",
        },
        asthma: {
          outdoor: "सामान्य गतिविधि करें; अपनी नियमित इनहेलर दवा पास रखें।",
          masks: "इस स्तर पर आवश्यक नहीं है।",
          windowsPurifier: "यदि पास में धुआँ न हो तो सामान्य वेंटिलेशन करें।",
        },
        everyone: {
          outdoor: "बाहरी व्यायाम और सामान्य गतिविधियों के लिए अच्छा समय।",
          masks: "आवश्यक नहीं।",
          windowsPurifier: "घर की हवा ताज़ा रखने के लिए खिड़कियाँ खोलें।",
        },
      },
    },
  },
  {
    id: "moderate",
    min: 51,
    max: 100,
    color: "#9a761c",
    bgColor: "#fbf5e4",
    borderColor: "#ecdeb4",
    label: { en: "Moderate", hi: "मध्यम" },
    guidance: {
      en: {
        children: {
          outdoor: "Outdoor play is fine; watch for coughing during heavy exertion.",
          masks: "Generally not needed unless right next to busy traffic.",
          windowsPurifier: "Ventilate during quieter traffic hours; use exhaust when cooking.",
        },
        elderly: {
          outdoor: "Light to moderate outdoor activity is suitable; pace heavy effort.",
          masks: "Optional near dusty roads or construction.",
          windowsPurifier: "Keep windows open briefly during cleaner hours.",
        },
        asthma: {
          outdoor: "Consider slightly shorter intense outdoor workouts if sensitive.",
          masks: "Consider an N95/KF94 along high-traffic routes.",
          windowsPurifier: "Close roadside windows at peak traffic; run purifier if available.",
        },
        everyone: {
          outdoor: "Normal outdoor plans are fine for most people.",
          masks: "Optional in dusty or congested areas.",
          windowsPurifier: "Ventilate away from peak rush-hour emissions.",
        },
      },
      hi: {
        children: {
          outdoor: "बाहर खेलना ठीक है; तेज़ भागदौड़ में खाँसी या थकान पर ध्यान दें।",
          masks: "भीड़-भाड़ वाले ट्रैफ़िक के अलावा सामान्यतः ज़रूरत नहीं।",
          windowsPurifier: "कम ट्रैफ़िक वाले समय में खिड़कियाँ खोलें; रसोई में एग्ज़ॉस्ट चलाएँ।",
        },
        elderly: {
          outdoor: "हल्की-मध्यम बाहरी गतिविधि ठीक है; भारी मेहनत में विश्राम लें।",
          masks: "धूल या निर्माण कार्य के पास वैकल्पिक।",
          windowsPurifier: "साफ़ घंटों में थोड़ी देर हवा आने दें।",
        },
        asthma: {
          outdoor: "संवेदनशील होने पर भारी बाहरी व्यायाम थोड़ा कम रखें।",
          masks: "व्यस्त सड़कों पर N95/KF94 मास्क पर विचार करें।",
          windowsPurifier: "पीक ट्रैफ़िक में सड़क की ओर की खिड़कियाँ बंद रखें; प्यूरीफायर चलाएँ।",
        },
        everyone: {
          outdoor: "अधिकांश लोगों के लिए सामान्य बाहरी योजनाएँ ठीक हैं।",
          masks: "धूल या ट्रैफ़िक वाली जगह पर वैकल्पिक।",
          windowsPurifier: "पीक ऑवर के बाहर वेंटिलेशन करें।",
        },
      },
    },
  },
  {
    id: "sensitive",
    min: 101,
    max: 150,
    color: "#b95c1e",
    bgColor: "#fdf0e6",
    borderColor: "#f0d2bc",
    label: { en: "Unhealthy for sensitive groups", hi: "संवेदनशील वर्ग के लिए अस्वस्थ" },
    guidance: {
      en: {
        children: {
          outdoor: "Shorten prolonged, vigorous outdoor play and take indoor breaks.",
          masks: "Well-fitting child N95/KN95 during longer outdoor commutes.",
          windowsPurifier: "Keep classroom/bedroom windows mostly closed; run HEPA purifier if available.",
        },
        elderly: {
          outdoor: "Prefer gentle walks during lower-AQI hours instead of midday effort.",
          masks: "Wear a snug N95/KF94 mask when near traffic or walking outdoors.",
          windowsPurifier: "Keep windows closed during peaks; ventilate only in cleaner windows.",
        },
        asthma: {
          outdoor: "Move strenuous workouts indoors and monitor symptoms closely.",
          masks: "Use a well-sealed N95/KF94 respirator for outdoor trips.",
          windowsPurifier: "Keep windows closed and run a HEPA purifier on medium/high.",
        },
        everyone: {
          outdoor: "Fine for routine errands; reduce heavy prolonged exertion outdoors.",
          masks: "Helpful for longer outdoor commutes.",
          windowsPurifier: "Limit open windows to cleaner forecast hours; avoid indoor smoke.",
        },
      },
      hi: {
        children: {
          outdoor: "लंबे और तेज़ बाहरी खेल कम करें और बीच-बीच में घर के अंदर विश्राम लें।",
          masks: "लंबे बाहरी सफ़र में सही फिट वाला बच्चों का N95/KN95 मास्क उपयोग करें।",
          windowsPurifier: "बेडरूम की खिड़कियाँ अधिकतर बंद रखें; उपलब्ध हो तो HEPA प्यूरीफायर चलाएँ।",
        },
        elderly: {
          outdoor: "दोपहर की मेहनत की जगह कम प्रदूषण वाले समय में हल्की सैर चुनें।",
          masks: "बाहर या ट्रैफ़िक के पास अच्छी फिट वाला N95/KF94 मास्क पहनें।",
          windowsPurifier: "पीक समय में खिड़कियाँ बंद रखें; केवल साफ़ समय में हवा आने दें।",
        },
        asthma: {
          outdoor: "कठिन व्यायाम घर के भीतर करें और लक्षणों पर ध्यान रखें।",
          masks: "बाहरी यात्राओं के लिए अच्छी सील वाला N95/KF94 मास्क पहनें।",
          windowsPurifier: "खिड़कियाँ बंद रखें और HEPA प्यूरीफायर मध्यम/तेज़ गति पर चलाएँ।",
        },
        everyone: {
          outdoor: "दैनिक काम ठीक हैं; लंबे समय तक भारी बाहरी श्रम कम करें।",
          masks: "लंबी बाहरी यात्राओं में उपयोगी।",
          windowsPurifier: "केवल साफ़ पूर्वानुमान घंटों में खिड़कियाँ खोलें; अंदर धुआँ न होने दें।",
        },
      },
    },
  },
  {
    id: "unhealthy",
    min: 151,
    max: 200,
    color: "#b43731",
    bgColor: "#fbeaea",
    borderColor: "#efc9c7",
    label: { en: "Unhealthy", hi: "अस्वस्थ" },
    guidance: {
      en: {
        children: {
          outdoor: "Move physical play indoors; avoid outdoor sports practices.",
          masks: "Use a well-fitting N95/KN95 for unavoidable outdoor travel.",
          windowsPurifier: "Keep windows closed; run a HEPA purifier in sleeping/play rooms.",
        },
        elderly: {
          outdoor: "Avoid prolonged outdoor activity; keep errands brief.",
          masks: "Wear a tight-fitting N95/KF94 respirator outside.",
          windowsPurifier: "Seal drafts where safe and keep indoor air filtered.",
        },
        asthma: {
          outdoor: "Stay indoors as much as possible and avoid outdoor exercise.",
          masks: "Wear a fitted N95/KF94 whenever stepping outside.",
          windowsPurifier: "Run purifier continuously with windows closed; avoid incense/frying fumes.",
        },
        everyone: {
          outdoor: "Cut back outdoor workouts; prefer indoor exercise.",
          masks: "Wear a well-fitting N95/KN95 for outdoor commutes.",
          windowsPurifier: "Keep windows shut and use kitchen exhaust without blocking safety vents.",
        },
      },
      hi: {
        children: {
          outdoor: "शारीरिक खेल घर के अंदर रखें; बाहरी खेल अभ्यास टालें।",
          masks: "ज़रूरी बाहरी यात्रा में सही फिट वाला N95/KN95 मास्क पहनें।",
          windowsPurifier: "खिड़कियाँ बंद रखें; सोने/खेलने के कमरे में HEPA प्यूरीफायर चलाएँ।",
        },
        elderly: {
          outdoor: "लंबे समय तक बाहर रहने से बचें; ज़रूरी काम छोटे रखें।",
          masks: "बाहर जाते समय अच्छी तरह फिट N95/KF94 मास्क पहनें।",
          windowsPurifier: "सुरक्षित तरीके से दरारें बंद रखें और अंदर की हवा फ़िल्टर करें।",
        },
        asthma: {
          outdoor: "यथासंभव घर के भीतर रहें और बाहरी व्यायाम से बचें।",
          masks: "बाहर निकलते समय हर बार फिट किया हुआ N95/KF94 मास्क लगाएँ।",
          windowsPurifier: "खिड़कियाँ बंद रखकर प्यूरीफायर लगातार चलाएँ; अगरबत्ती/तले धुएं से बचें।",
        },
        everyone: {
          outdoor: "बाहरी कसरत कम करें और घर के अंदर व्यायाम चुनें।",
          masks: "बाहरी यात्रा के लिए सही फिट N95/KN95 मास्क पहनें।",
          windowsPurifier: "खिड़कियाँ बंद रखें और रसोई में एग्ज़ॉस्ट का उपयोग करें।",
        },
      },
    },
  },
  {
    id: "very_unhealthy",
    min: 201,
    max: 300,
    color: "#763374",
    bgColor: "#f5eaf5",
    borderColor: "#e1c7e1",
    label: { en: "Very unhealthy", hi: "बहुत अस्वस्थ" },
    guidance: {
      en: {
        children: {
          outdoor: "Cancel outdoor play; keep children indoors in a cleaner room.",
          masks: "Fitted N95/KN95 required for any necessary outdoor transit.",
          windowsPurifier: "Close windows/door gaps; run purifier continuously.",
        },
        elderly: {
          outdoor: "Stay indoors and avoid outdoor exertion.",
          masks: "Fitted N95/KF94 if going outdoors is unavoidable.",
          windowsPurifier: "Create a cleaner indoor room with closed windows and active filtration.",
        },
        asthma: {
          outdoor: "Remain indoors; follow your clinician's asthma action plan if symptoms flare.",
          masks: "Wear a fitted N95/KF94 outdoors; masks do not filter gases.",
          windowsPurifier: "Keep purifier on high in your main room; eliminate indoor smoke sources.",
        },
        everyone: {
          outdoor: "Avoid outdoor exercise and minimize time spent outside.",
          masks: "Wear a well-sealed N95/KN95 whenever outdoors.",
          windowsPurifier: "Keep all exterior windows closed; run HEPA filtration indoors.",
        },
      },
      hi: {
        children: {
          outdoor: "बाहरी खेल रद्द करें; बच्चों को घर के अधिक साफ़ कमरे में रखें।",
          masks: "किसी भी ज़रूरी बाहरी यात्रा में फिट N95/KN95 मास्क लगाएँ।",
          windowsPurifier: "खिड़की-दरवाज़ों की दरारें बंद रखें और प्यूरीफायर लगातार चलाएँ।",
        },
        elderly: {
          outdoor: "घर के भीतर रहें और बाहरी मेहनत से बचें।",
          masks: "बाहर जाना अनिवार्य हो तो फिट N95/KF94 मास्क पहनें।",
          windowsPurifier: "खिड़कियाँ बंद रखकर फ़िल्टरेशन वाला एक साफ़ कमरा बनाएँ।",
        },
        asthma: {
          outdoor: "अंदर रहें; लक्षण बढ़ने पर अपने डॉक्टर की अस्थमा योजना का पालन करें।",
          masks: "बाहर फिट N95/KF94 पहनें; ध्यान रहे मास्क गैस नहीं छानते।",
          windowsPurifier: "मुख्य कमरे में प्यूरीफायर तेज़ रखें और अंदर के धुएँ के स्रोत बंद करें।",
        },
        everyone: {
          outdoor: "बाहरी व्यायाम टालें और बाहर का समय न्यूनतम रखें।",
          masks: "बाहर रहते समय अच्छी सील वाला N95/KN95 मास्क पहनें।",
          windowsPurifier: "सभी बाहरी खिड़कियाँ बंद रखें और घर में HEPA फ़िल्टरेशन चलाएँ।",
        },
      },
    },
  },
  {
    id: "hazardous",
    min: 301,
    max: Infinity,
    color: "#6b1f31",
    bgColor: "#f4e6e9",
    borderColor: "#dfc0c7",
    label: { en: "Hazardous", hi: "गंभीर / खतरनाक" },
    guidance: {
      en: {
        children: {
          outdoor: "Stay strictly indoors; avoid outdoor exposure.",
          masks: "Use a properly fitted respirator for essential outdoor movement only.",
          windowsPurifier: "Keep rooms sealed safely with continuous HEPA filtration.",
        },
        elderly: {
          outdoor: "Remain indoors and postpone non-essential outdoor trips.",
          masks: "Fitted N95/KF94 for essential travel only.",
          windowsPurifier: "Stay in a filtered indoor room with windows tightly closed.",
        },
        asthma: {
          outdoor: "Stay indoors; seek medical care promptly if breathing worsens.",
          masks: "Fitted N95/KF94 for urgent trips only.",
          windowsPurifier: "Run purifiers continuously; wet-mop dust instead of dry sweeping.",
        },
        everyone: {
          outdoor: "Avoid all outdoor physical exertion; keep trips essential only.",
          masks: "Fitted N95/KN95/KF94 strongly advised for any time outside.",
          windowsPurifier: "Keep windows closed, seal obvious drafts safely, and run filtration.",
        },
      },
      hi: {
        children: {
          outdoor: "पूरी तरह घर के अंदर रहें; बाहरी संपर्क से बचें।",
          masks: "केवल अति आवश्यक बाहरी आवागमन में सही फिट मास्क पहनें।",
          windowsPurifier: "कमरे सुरक्षित रूप से बंद रखें और लगातार HEPA फ़िल्टरेशन चलाएँ।",
        },
        elderly: {
          outdoor: "घर के भीतर रहें और गैर-ज़रूरी बाहर जाना टालें।",
          masks: "केवल ज़रूरी यात्रा में फिट N95/KF94 पहनें।",
          windowsPurifier: "खिड़कियाँ बंद कर फ़िल्टर किए हुए कमरे में रहें।",
        },
        asthma: {
          outdoor: "अंदर रहें; सांस लेने में तकलीफ़ बढ़े तो तुरंत चिकित्सकीय सहायता लें।",
          masks: "अत्यावश्यक यात्रा में ही फिट N95/KF94 पहनें।",
          windowsPurifier: "प्यूरीफायर लगातार चलाएँ; सूखी झाड़ू की जगह गीला पोंछा लगाएँ।",
        },
        everyone: {
          outdoor: "हर प्रकार की बाहरी मेहनत से बचें और केवल ज़रूरी यात्रा करें।",
          masks: "बाहर किसी भी समय के लिए फिट N95/KN95/KF94 की सलाह दी जाती है।",
          windowsPurifier: "खिड़कियाँ बंद रखें, सुरक्षित रूप से दरारें रोकें और फ़िल्टरेशन चलाएँ।",
        },
      },
    },
  },
];

export function getAqiBand(aqi: number | null | undefined): AqiBandConfig | null {
  if (aqi === null || aqi === undefined || !Number.isFinite(aqi) || aqi < 0) return null;
  const rounded = Math.round(aqi);
  return AQI_BANDS.find((band) => rounded >= band.min && rounded <= band.max) ?? AQI_BANDS[AQI_BANDS.length - 1];
}

export function getRelevantHealthGroups(profile: HouseholdProfile): HealthGroupKey[] {
  const relevant = new Set<HealthGroupKey>();
  for (const member of profile.members) {
    if (member.ageGroup === "child" || member.vulnerabilities.includes("child")) {
      relevant.add("children");
    }
    if (member.ageGroup === "older_adult" || member.vulnerabilities.includes("older_adult")) {
      relevant.add("elderly");
    }
    if (member.vulnerabilities.includes("asthma") || member.vulnerabilities.includes("heart_lung")) {
      relevant.add("asthma");
    }
  }
  if (relevant.size === 0) relevant.add("everyone");
  return [...relevant];
}
