export const DICTIONARIES = {
  en: {
    workspace: "WORKSPACE",
    assessment: "ASSESSMENT",
    administration: "ADMINISTRATION",
    dashboard: "Dashboard",
    questionBank: "Question Bank",
    blueprints: "Blueprints",
    papers: "Papers",
    moderation: "Moderation",
    assessments: "Assessments",
    results: "Results",
    itemAnalysis: "Item Analysis",
    usersCourses: "Users & Courses",
    signOut: "Sign out",
  },
  hi: {
    workspace: "कार्यक्षेत्र",
    assessment: "मूल्यांकन",
    administration: "प्रशासन",
    dashboard: "डैशबोर्ड",
    questionBank: "प्रश्न बैंक",
    blueprints: "ब्लूप्रिंट",
    papers: "प्रश्न पत्र",
    moderation: "मॉडरेशन",
    assessments: "परीक्षाएँ",
    results: "परिणाम",
    itemAnalysis: "आइटम विश्लेषण",
    usersCourses: "उपयोगकर्ता और पाठ्यक्रम",
    signOut: "लॉग आउट",
  },
};

export function getDictionary(locale = "en") {
  return DICTIONARIES[locale] || DICTIONARIES.en;
}
