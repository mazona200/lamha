import type { Dict } from "../index";

// App frame: navigation, account menu, shared buttons and messages.
export default {
  Overview: "نظرة عامة",
  Details: "التفاصيل",
  Clients: "العملاء",
  Profit: "الأرباح",
  Invoices: "الفواتير",
  Data: "البيانات",
  Connections: "الربط",
  "Manual data": "بيانات يدوية",
  "Sync log": "سجل المزامنة",
  Workspace: "مساحة العمل",
  "Team & client logins": "الفريق وحسابات العملاء",
  Settings: "الإعدادات",
  "Your account": "حسابك",
  You: "أنت",
  "Sign out": "تسجيل الخروج",
  "Open menu": "فتح القائمة",
  "Main navigation": "التنقل الرئيسي",
  "Powered by {brand}": "مدعوم من {brand}",
  "Install app": "تثبيت التطبيق",
  Language: "اللغة",
  Save: "حفظ",
  Cancel: "إلغاء",
  Close: "إغلاق",
  "Saving…": "جارٍ الحفظ…",
  "Amounts in {currency}; other currencies converted at daily rates.": "المبالغ بعملة {currency}، وتُحوَّل العملات الأخرى بأسعار الصرف اليومية.",
  "Rates by Exchange Rate API": "أسعار الصرف من Exchange Rate API",
  "Email:": "البريد الإلكتروني:",
  "Password:": "كلمة المرور:",

  // Default page title and description (browser tab, link previews)
  "{brand} — ad reporting for agencies": "{brand} — تقارير الإعلانات للوكالات",
  "Every client's Meta, Google, TikTok, Snapchat and Amazon ads in one dashboard. Automatic daily sync, client logins, any currency.":
    "إعلانات كل عملائك على Meta وGoogle وTikTok وSnapchat وAmazon في لوحة واحدة. مزامنة يومية تلقائية، وحسابات دخول للعملاء، وبأي عملة.",

  // Landing-page dashboard preview (example numbers)
  "Example dashboard with sample numbers": "لوحة تحكم توضيحية بأرقام افتراضية",
  "Overview · Last 14 days · example data": "نظرة عامة · آخر 14 يومًا · بيانات توضيحية",
  Improving: "في تحسّن",
  "Herbal Co: cost per result down 18%": "Herbal Co: انخفضت تكلفة النتيجة 18%",
  Watch: "للمتابعة",
  "“Story Ads” cost per result up 31%": "ارتفعت تكلفة النتيجة في «Story Ads» بنسبة 31%",
} satisfies Dict;
