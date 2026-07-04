// Bundled marketing databases for CreativeSys.
// All text is authored as ready-to-ship reference content.

export type Angle = {
  id: number;
  name: string;
  hooks: string[];
  structure: string;
};

export const ECOM_ANGLES: Angle[] = [
  { id: 1, name: "Daily Problem Solver", hooks: ["مازلت تعاني من...", "تعبت من..."], structure: "Problem → Product → Relief" },
  { id: 2, name: "Instant Demonstration", hooks: ["شوف بعينيك", "ركز مليح"], structure: "Show → Prove → CTA" },
  { id: 3, name: "Time Saver", hooks: ["في ثواني برك...", "وفر وقتك"], structure: "Slow Way → Product → Fast Result" },
  { id: 4, name: "Effort Reduction", hooks: ["من غير تعب", "من غير مجهود"], structure: "Hard Effort → Product → Easy Result" },
  { id: 5, name: "Before / After Transformation", hooks: ["شوف الفرق", "قبل وبعد"], structure: "Before → Product → After" },
  { id: 6, name: "Convenience Upgrade", hooks: ["أسهل طريقة باش...", "بضغطة برك"], structure: "Old Complexity → Product → One-Click" },
  { id: 7, name: "Family Comfort", hooks: ["على خاطر دارك", "راحة ليك ولعيلتك"], structure: "Family Pain → Product → Family Peace" },
  { id: 8, name: "Save Money", hooks: ["علاش تصرف أكثر؟", "وفر فلوسك"], structure: "Wasted Money → Product → Savings" },
  { id: 9, name: "Replace Traditional Method", hooks: ["ما تعاودش الغلطة", "نسى الطريقة القديمة"], structure: "Old Way → Problems → New Way" },
  { id: 10, name: "Multiple Benefits In One", hooks: ["واحد يعمل الكل", "ثلاثة في واحد"], structure: "Feature 1 → Feature 2 → Feature 3" },
  { id: 11, name: "Satisfaction Demonstration", hooks: ["شوف ردة فعلها", "جربها وحكم"], structure: "Problem → Product → Reaction" },
  { id: 12, name: "Problem → Demo → Result (WINNER)", hooks: ["الحل اللي كنت تلوج عليه", "توا فما حل"], structure: "Problem → Demo → Result" },
];

export const LEVINGER_SELVES = {
  actual: {
    label: "Actual Self (who they are today)",
    charges: [
      { name: "Negative-Strong (Frustrations)", example: "Overwhelmed, stuck, ashamed of the current situation." },
      { name: "Positive-Gentle (Routine)", example: "Comfortable but bored, going through motions." },
    ],
  },
  ideal: {
    label: "Ideal Self (who they want to become)",
    charges: [
      { name: "Positive-Strong (Euphoria/Success)", example: "Winning, admired, thriving." },
      { name: "Positive-Gentle (Relief)", example: "Calm, in control, finally at peace." },
    ],
  },
  ought: {
    label: "Ought Self (who they should be)",
    charges: [
      { name: "Negative-Strong (Shame/Social pressure)", example: "Judged by family, peers, or community." },
      { name: "Positive-Gentle (Pride/Validation)", example: "Approved of, respected, seen as responsible." },
    ],
  },
};

export const DARIJA_HOOKS = [
  "تعرف علاش الناس الكل تحكي على هذا؟",
  "سر صغير أما فرق كبير",
  "غلطة يعملو فيها برشة ناس",
  "قبل ما تشري أي منتج شوف هذا",
];

export const DARIJA_PAIN = [
  "يضيعلك الوقت",
  "تخسر فلوسك",
  "مصروف زايد",
  "متعب برشة",
  "معقد",
  "فوضى",
  "معاناة يومية",
];

export const DARIJA_CONNECTORS = [
  "أما الحل موجود",
  "وهنا يجي دور...",
  "خاطر",
  "أما",
  "مالا",
  "زيد",
  "برك",
  "يعني",
  "هكا علاش",
];

export const DARIJA_TRUST = [
  "الدفع عند الاستلام",
  "ضمان جودة",
  "مجرب ومضمون",
  "آلاف الحرفاء جربوه",
];

export const DARIJA_CTA = [
  "اطلب توا",
  "انزل على البوطون تحت",
  "عدي كوموند توا",
  "الحق العرض",
];

// Fusha (MSA) → Darija swap suggestions used by the Colloquial Dialect Linter.
export const FUSHA_TO_DARIJA: Record<string, string[]> = {
  "لكن": ["أما"],
  "لأن": ["خاطر", "على خاطر"],
  "الآن": ["توا"],
  "جدا": ["برشة", "ياسر"],
  "كثيرا": ["برشة"],
  "فقط": ["برك"],
  "أيضا": ["زادة", "زيد"],
  "لماذا": ["علاش"],
  "كيف": ["كيفاش"],
  "ماذا": ["شنوة", "آش"],
  "هذا": ["هذا", "هاذاك"],
  "نحن": ["أحنا"],
  "أريد": ["نحب"],
  "يوجد": ["فما"],
  "لا يوجد": ["ماكانش"],
  "سريعا": ["فيسع"],
  "قليلا": ["شوية"],
  "الآلاف": ["آلاف"],
  "الناس": ["الناس"],
  "المنتج": ["البرودوي", "المنتج"],
  "شراء": ["شراية"],
  "اشتري": ["اشري"],
  "غالبا": ["أغلب الوقت"],
  "بسبب": ["على خاطر"],
  "لذلك": ["مالا", "هكا علاش"],
};

export const SKELETONS = [
  { id: "ugc", name: "UGC", desc: "Handheld creator monologue" },
  { id: "vsl", name: "VSL", desc: "Long-form voiceover sales letter" },
  { id: "mashup", name: "Mash-up", desc: "Rapid-cut multi-clip montage" },
  { id: "native", name: "Native Ads", desc: "Feels like organic content" },
  { id: "static", name: "Statics", desc: "Image + text overlays" },
];

export const TRIGGERS = [
  { id: "curiosity", name: "Curiosity", desc: "Open loop, tease reveal" },
  { id: "status", name: "Status", desc: "Aspirational identity" },
  { id: "convenience", name: "Convenience", desc: "Effortless upgrade" },
  { id: "safety", name: "Safety", desc: "Risk removal, guarantees" },
];

export const CATEGORIES = ["Household", "Beauty", "Kitchen", "Gadgets", "Health"];
