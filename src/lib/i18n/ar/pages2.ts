import type { Dict } from "../index";

// Connections, manual data, sync log, team, settings, account, welcome and office TV.
export default {
  // Shared
  Status: "الحالة",
  Error: "خطأ",
  Name: "الاسم",
  Email: "البريد الإلكتروني",
  Edit: "تعديل",
  Delete: "حذف",
  Revenue: "الإيرادات",
  "Sync now": "مزامنة الآن",
  "Syncing… this can take a few minutes": "جارٍ المزامنة… قد يستغرق ذلك بضع دقائق",
  "{n} ad accounts": "الحسابات الإعلانية: {n}",

  // Labels rendered from arrays (platforms, sources, result types, statuses)
  "Meta (Facebook & Instagram)": "Meta (Facebook و Instagram)",
  "Google Ads": "إعلانات Google",
  "TikTok Ads": "إعلانات TikTok",
  "Snapchat Ads": "إعلانات Snapchat",
  "Amazon Ads": "إعلانات Amazon",
  Manual: "يدوي",
  "All conversions": "كل التحويلات",
  Leads: "العملاء المحتملون",
  Purchases: "المشتريات",
  Conversations: "المحادثات",
  "on track": "ضمن المسار",
  overspending: "إنفاق زائد",
  underspending: "إنفاق أقل من المخطط",

  // Connections
  "Sign in once per platform. Every ad account you manage is found automatically and refreshed every day.":
    "سجّل الدخول مرة واحدة لكل منصة، وسنعثر تلقائيًا على كل حساب إعلاني تديره ونحدّثه يوميًا.",
  "{platform} connected — found 1 ad account. Click “Sync now” to pull the numbers straight away.":
    "تم ربط {platform} — عثرنا على حساب إعلاني واحد. اضغط «مزامنة الآن» لجلب الأرقام فورًا.",
  "{platform} connected — found {n} ad accounts. Click “Sync now” to pull the numbers straight away.":
    "تم ربط {platform} — عدد الحسابات الإعلانية التي عثرنا عليها: {n}. اضغط «مزامنة الآن» لجلب الأرقام فورًا.",
  "{platform} connected — found your ad accounts. Click “Sync now” to pull the numbers straight away.":
    "تم ربط {platform} — عثرنا على حساباتك الإعلانية. اضغط «مزامنة الآن» لجلب الأرقام فورًا.",
  "That connection didn’t go through. The card below shows what went wrong.": "لم يكتمل الربط. توضّح البطاقة أدناه سبب المشكلة.",
  Connected: "مربوط",
  "Reconnect needed": "يلزم إعادة الربط",
  "Not connected": "غير مربوط",
  "updated {time}": "حُدّث {time}",
  "waiting for first sync": "بانتظار أول مزامنة",
  "Coming soon — this integration is awaiting platform approval.": "قريبًا — هذا الربط بانتظار موافقة المنصة.",
  "Amazon region": "منطقة Amazon",
  Reconnect: "إعادة الربط",
  "Connect {platform}": "ربط {platform}",
  Disconnect: "إلغاء الربط",
  "Anything else": "أي مصدر آخر",
  "Influencers, LinkedIn, X, offline media, CRM sales — add them by hand or import a CSV.":
    "المؤثرون أو LinkedIn أو X أو الإعلانات التقليدية أو مبيعات CRM — أضفها يدويًا أو استورد ملف CSV.",
  "Add manual data": "إضافة بيانات يدوية",
  "We only ask for read access to ad performance. We never change your campaigns or budgets. Disconnecting deletes the stored access token; past numbers stay until you delete them.":
    "نطلب صلاحية قراءة أداء الإعلانات فقط، ولا نغيّر حملاتك أو ميزانياتك أبدًا. يحذف إلغاء الربط رمز الوصول المحفوظ، وتبقى الأرقام السابقة حتى تحذفها.",
  "Facebook & Instagram ad accounts you can access in Business Manager.":
    "حسابات Facebook و Instagram الإعلانية التي يمكنك الوصول إليها في Business Manager.",
  "Every account under your Google Ads manager (MCC) account.": "كل الحسابات التابعة لحسابك الإداري (MCC) في Google Ads.",
  "Advertiser accounts in your TikTok Business Center.": "حسابات المعلنين في TikTok Business Center الخاص بك.",
  "Ad accounts in your Snapchat Business organisation.": "الحسابات الإعلانية في مؤسستك على Snapchat Business.",
  "Sponsored Products, Brands and Display for every Amazon store you manage (Egypt, UAE, Saudi and more).":
    "إعلانات Sponsored Products و Brands و Display لكل متجر Amazon تديره (مصر والإمارات والسعودية وغيرها).",
  "Europe & Middle East (Egypt, UAE, Saudi, UK…)": "أوروبا والشرق الأوسط (مصر، الإمارات، السعودية، المملكة المتحدة…)",
  "North America (US, Canada, Mexico, Brazil)": "أمريكا الشمالية (الولايات المتحدة، كندا، المكسيك، البرازيل)",
  "Far East (Japan, Australia, Singapore)": "الشرق الأقصى (اليابان، أستراليا، سنغافورة)",

  // Manual data
  "For channels without an integration — influencers, LinkedIn, X, TV, print, events, or sales from your CRM. Entries show up in every report next to synced data.":
    "للقنوات التي لا يتوفر لها ربط — المؤثرون أو LinkedIn أو X أو التلفزيون أو المطبوعات أو الفعاليات أو المبيعات من CRM. تظهر الإدخالات في كل تقرير بجانب البيانات المتزامنة.",
  "Add a client first, then you can log data against it.": "أضف عميلًا أولًا، ثم يمكنك تسجيل البيانات له.",
  "Add a client →": "إضافة عميل ←",
  "Add an entry": "إضافة إدخال",
  "A date range is spread evenly across its days.": "يُوزَّع النطاق الزمني بالتساوي على أيامه.",
  "Choose…": "اختر…",
  Channel: "القناة",
  "e.g. Influencers": "مثلًا: المؤثرون",
  "e.g. October creators": "مثلًا: صنّاع محتوى أكتوبر",
  From: "من",
  To: "إلى",
  "(same day if blank)": "(اليوم نفسه إذا تُرك فارغًا)",
  Note: "ملاحظة",
  "(optional, only you see it)": "(اختياري، لا يراه غيرك)",
  "Add entry": "إضافة الإدخال",
  "Import a CSV": "استيراد ملف CSV",
  "Up to 5,000 rows. New client names are created automatically.": "حتى 5,000 صف. تُنشأ أسماء العملاء الجديدة تلقائيًا.",
  Template: "القالب",
  "Columns:": "الأعمدة:",
  "Only {date}, {client} and {channel} are required.": "الأعمدة المطلوبة فقط: {date} و{client} و{channel}.",
  "Use {col} to spread a row over several days.": "استخدم {col} لتوزيع صف على عدة أيام.",
  "Dates are YYYY-MM-DD.": "التواريخ بصيغة YYYY-MM-DD.",
  Import: "استيراد",
  Entries: "الإدخالات",
  "Latest 200": "آخر 200",
  "{n} total": "الإجمالي: {n}",
  "No manual entries yet.": "لا توجد إدخالات يدوية بعد.",
  Dates: "التواريخ",
  "Channel · campaign": "القناة · الحملة",
  Actions: "الإجراءات",
  "Delete entry {channel} {date}": "حذف إدخال {channel} بتاريخ {date}",

  // Sync log
  "Runs automatically every morning and re-checks the last 30 days, because platforms keep updating recent numbers.":
    "تعمل المزامنة تلقائيًا كل صباح وتعيد فحص آخر 30 يومًا، لأن المنصات تواصل تحديث الأرقام الحديثة.",
  "No syncs yet. Connect a platform, then click “Sync now”.": "لا توجد مزامنات بعد. اربط منصة ثم اضغط «مزامنة الآن».",
  Started: "البدء",
  Trigger: "طريقة التشغيل",
  Platforms: "المنصات",
  Problems: "المشكلات",
  "{platform}: {accounts} accounts, {rows} rows": "{platform}: الحسابات {accounts}، الصفوف {rows}",
  "No platforms connected": "لا توجد منصات مربوطة",
  "…and {n} more": "…و{n} غيرها",
  "{n} accounts queued for the next run (time limit)": "حسابات بانتظار التشغيل التالي (بسبب حد الوقت): {n}",
  Complete: "مكتمل",
  Running: "قيد التشغيل",
  Partial: "جزئي",
  Failed: "فشل",
  Daily: "يومي",
  "Auto refresh": "تحديث تلقائي",

  // Team & clients
  "Team & clients": "الفريق والعملاء",
  People: "الأشخاص",
  Owner: "المالك",
  Team: "الفريق",
  Access: "الصلاحية",
  "Client — one client only": "عميل — عميل واحد فقط",
  "Team member — everything": "عضو فريق — كل شيء",
  "(for client access)": "(لصلاحية العميل)",
  "Create login": "إنشاء حساب دخول",
  "(you)": "(أنت)",
  "Reset password": "إعادة تعيين كلمة المرور",
  Remove: "إزالة",
  "Give a client their own login": "امنح عميلًا حساب دخول خاصًا به",
  "They’ll see a live dashboard with only their numbers — in your brand.": "سيرى لوحة مباشرة بأرقامه فقط — بهوية علامتك.",
  "Invite a client": "دعوة عميل",
  "Invite someone": "دعوة شخص",
  "Team members see every client. Client logins see only their own dashboard.":
    "يرى أعضاء الفريق كل العملاء، أما حسابات العملاء فلا ترى إلا لوحتها.",
  "1 ad account": "حساب إعلاني واحد",
  "1 login": "حساب دخول واحد",
  "{n} logins": "حسابات الدخول: {n}",
  "No ad accounts yet": "لا توجد حسابات إعلانية بعد",
  "Open dashboard": "فتح اللوحة",
  "Edit {name}": "تعديل {name}",
  "Match keywords help new ad accounts find this client automatically.":
    "تساعد كلمات المطابقة الحسابات الإعلانية الجديدة على الارتباط بهذا العميل تلقائيًا.",
  "Other names in their ad accounts": "أسماء أخرى في حساباته الإعلانية",
  "(comma-separated)": "(مفصولة بفواصل)",
  "A “result” for this client is": "«النتيجة» لهذا العميل هي",
  "(drives cost per result)": "(تُحتسب منها تكلفة النتيجة)",
  "Delete client": "حذف العميل",
  "Its ad accounts become unassigned (numbers are kept); its client logins are removed.":
    "تصبح حساباته الإعلانية غير مُسندة (مع الاحتفاظ بالأرقام)، وتُزال حسابات الدخول الخاصة به.",
  "No clients yet. They’re created automatically when synced accounts start spending, or add one now.":
    "لا يوجد عملاء بعد. يُنشؤون تلقائيًا عندما تبدأ الحسابات المتزامنة في الإنفاق، أو أضف عميلًا الآن.",
  "Ad accounts appear here after you connect a platform.": "تظهر الحسابات الإعلانية هنا بعد ربط منصة.",
  "Client for {account}": "عميل {account}",
  "— Needs a client —": "— بحاجة إلى عميل —",
  Unassigned: "غير مُسند",
  Live: "مباشر",
  Waiting: "بالانتظار",
  "1 team member": "عضو فريق واحد",
  "{n} team members": "أعضاء الفريق: {n}",
  "1 client login": "حساب عميل واحد",
  "{n} client logins": "حسابات العملاء: {n}",
  "{n} need a client": "بحاجة إلى عميل: {n}",
  "Add client": "إضافة عميل",
  "Add a client": "إضافة عميل",
  "New ad accounts whose names match are assigned to it automatically.":
    "تُسند إليه تلقائيًا الحسابات الإعلانية الجديدة التي تطابق أسماؤها.",
  "Client name": "اسم العميل",
  "(optional, comma-separated)": "(اختياري، مفصولة بفواصل)",
  "e.g. brand ksa, brandstore": "مثلًا: brand ksa, brandstore",

  // Settings
  "Your own password is under {link}.": "كلمة مرورك الخاصة موجودة في {link}.",
  Design: "التصميم",
  "Theme, colour, logo and style — your team and every client login see this unless they pick their own.":
    "المظهر واللون والشعار والنمط — يراه فريقك وكل حسابات العملاء ما لم يختاروا تصميمهم الخاص.",
  "Save design": "حفظ التصميم",
  "Plan: Free beta": "الخطة: نسخة تجريبية مجانية",
  "Agency name": "اسم الوكالة",
  "Reporting currency": "عملة التقارير",
  "(all amounts)": "(لكل المبالغ)",
  Timezone: "المنطقة الزمنية",
  "(defines “today”)": "(تحدّد «اليوم»)",
  "Save changes": "حفظ التغييرات",
  "Workspace language": "لغة مساحة العمل",
  "The default for teammates who haven’t picked their own, and for client logins.":
    "اللغة الافتراضية لأعضاء الفريق الذين لم يختاروا لغتهم، ولحسابات العملاء.",
  "Billing details": "بيانات الفوترة",
  "Printed on every invoice you create under Invoices.": "تُطبع على كل فاتورة تنشئها في قسم الفواتير.",
  "Company legal name": "الاسم القانوني للشركة",
  Address: "العنوان",
  "Tax ID / commercial registry": "الرقم الضريبي / السجل التجاري",
  "Pay within (days)": "مهلة الدفع (بالأيام)",
  "Bank / payment details": "البيانات البنكية / بيانات الدفع",
  "Bank, account name, IBAN, InstaPay…": "البنك، اسم الحساب، IBAN، InstaPay…",
  "Footer note": "ملاحظة التذييل",
  "Thank you for your business.": "شكرًا لتعاملكم معنا.",
  "Save billing details": "حفظ بيانات الفوترة",
  "Delete workspace": "حذف مساحة العمل",
  "Permanently deletes every client, number, connection and login in “{name}”.":
    "يحذف نهائيًا كل العملاء والأرقام والحسابات المربوطة وحسابات الدخول في «{name}».",
  "Type the workspace name to confirm": "اكتب اسم مساحة العمل للتأكيد",

  // Your account
  "Signed in as {name}": "مسجّل الدخول باسم {name}",
  "Only you see this. Arabic switches the whole app to right-to-left.":
    "هذا الإعداد خاص بك وحدك. تحوّل العربية التطبيق بالكامل إلى الاتجاه من اليمين إلى اليسار.",
  "Workspace default ({language})": "لغة مساحة العمل الافتراضية ({language})",
  Appearance: "المظهر",
  "Your own theme, colour and style. Anything left on “Default” follows {name}’s design.":
    "مظهرك ولونك ونمطك الخاص. كل ما يبقى على «افتراضي» يتبع تصميم {name}.",
  "Morning summary": "الملخص الصباحي",
  "An email to {email} after the daily sync: yesterday’s numbers, what needs attention and the biggest clients.":
    "رسالة إلى {email} بعد المزامنة اليومية: أرقام الأمس، وما يحتاج إلى انتباه، وأكبر العملاء.",
  "Email sending isn’t switched on for this app yet, so nothing is sent for now. Your choice is saved and starts working once it is.":
    "إرسال البريد غير مفعّل لهذا التطبيق بعد، لذا لن يُرسل شيء حاليًا. اختيارك محفوظ وسيبدأ العمل فور تفعيله.",
  "Email me a morning summary": "أرسل لي ملخصًا صباحيًا بالبريد",
  Preview: "معاينة",
  "Send me one now": "أرسل لي واحدًا الآن",
  "Change password": "تغيير كلمة المرور",
  "Current password": "كلمة المرور الحالية",
  "New password": "كلمة المرور الجديدة",
  "(10+ characters)": "(10 أحرف على الأقل)",
  // Morning summary preview
  "Morning summary preview": "معاينة الملخص الصباحي",
  "Subject: {subject}": "الموضوع: {subject}",
  "Email preview": "معاينة البريد",

  // Welcome (second sign-up step)
  "Make it yours": "خصّص مظهرك",
  "Make {workspace} yours": "خصّص {workspace} على طريقتك",
  "Step 2 of 2 · Workspace created": "الخطوة 2 من 2 · تم إنشاء مساحة العمل",
  "Choose how your dashboard looks. Your clients see the same design when they log in. You can change it any time in Settings.":
    "اختر شكل لوحتك. يرى عملاؤك التصميم نفسه عند تسجيل الدخول، ويمكنك تغييره في أي وقت من الإعدادات.",
  "Skip for now": "تخطَّ الآن",
  "Save and open my dashboard": "حفظ وفتح لوحتي",

  // Office TV
  "last 7 days": "آخر 7 أيام",
  "All clients": "كل العملاء",
  "Active clients": "العملاء النشطون",
  "Budget: {spent} of {budget}": "الميزانية: {spent} من {budget}",

  // Settings and account tabs
  "General": "عام",
  "Billing": "الفوترة",
  "Preferences": "التفضيلات",
} satisfies Dict;
