import type { Dict } from "../index";

// Public pages (landing, sign-in, sign-up, legal) and the messages returned by
// the app's server actions (src/app/app/actions.ts).
export default {
  // Public header and footer, shared legal bits
  "Sign in": "تسجيل الدخول",
  "Start free": "ابدأ مجانًا",
  Privacy: "الخصوصية",
  Terms: "الشروط",
  "Data deletion": "حذف البيانات",
  "Read the {link}.": "اطّلع على {link}.",
  "Last updated {date}": "آخر تحديث: {date}",
  "the support address shown in the app": "عنوان الدعم الظاهر في التطبيق",

  // Landing
  "{brand} — ad reporting for agencies": "{brand} — تقارير الإعلانات للوكالات",
  "Every client's Meta, Google, TikTok, Snapchat and Amazon ads in one dashboard. Automatic daily sync, client logins, any currency.":
    "إعلانات كل عملائك على Meta وGoogle وTikTok وSnapchat وAmazon في لوحة واحدة. مزامنة يومية تلقائية، وحسابات دخول للعملاء، وأي عملة.",
  "Free during beta": "مجاني خلال الفترة التجريبية",
  "All your clients’ ads. One dashboard. Updated every morning.": "إعلانات كل عملائك. لوحة واحدة. تتحدّث كل صباح.",
  "{brand} pulls Meta, Google, TikTok, Snapchat and Amazon ads for every client into one place — so your team stops building reports and your clients stop asking for them.":
    "يجمع {brand} إعلانات Meta وGoogle وTikTok وSnapchat وAmazon لكل عملائك في مكان واحد — فيتوقف فريقك عن إعداد التقارير، ويتوقف عملاؤك عن طلبها.",
  "Create your agency workspace": "أنشئ مساحة عمل وكالتك",
  "No credit card. Set up in about five minutes.": "بلا بطاقة ائتمان. الإعداد في نحو خمس دقائق.",
  "Connect once, never export again": "اربط مرة واحدة، وانسَ التصدير إلى الأبد",
  "Sign in with Meta, Google Ads, TikTok, Snapchat and Amazon Ads. Every client ad account is found and refreshed every morning.":
    "سجّل الدخول عبر Meta وGoogle Ads وTikTok وSnapchat وAmazon Ads، وسنعثر على كل حساب إعلاني لعملائك ونحدّثه كل صباح.",
  "One view across every client": "رؤية واحدة لكل عملائك",
  "Spend, results, cost per result, CTR, CPC, CPM, revenue and ROAS — by client, platform and campaign, against the previous period.":
    "الإنفاق والنتائج وتكلفة النتيجة وCTR وCPC وCPM والإيرادات وROAS — حسب العميل والمنصة والحملة، مقارنةً بالفترة السابقة.",
  "A login for each client": "حساب دخول لكل عميل",
  "Clients see their own live dashboard and nothing else. No more Monday-morning screenshot reports.":
    "يرى كل عميل لوحته المباشرة ولا شيء غيرها. وداعًا لتقارير لقطات الشاشة في بداية كل أسبوع.",
  "Built for MENA currencies": "مصمَّم لعملات الشرق الأوسط وشمال أفريقيا",
  "Accounts in EGP, SAR, AED or USD are converted at daily rates into the one currency you report in.":
    "تُحوَّل الحسابات بعملات EGP أو SAR أو AED أو USD بأسعار الصرف اليومية إلى العملة الواحدة التي تُعدّ بها تقاريرك.",
  "Everything else, by hand": "وكل ما عدا ذلك، يدويًا",
  "Influencers, LinkedIn, offline media or CRM sales — add them in a form or a CSV and they sit beside the synced data.":
    "المؤثرون أو LinkedIn أو الإعلانات التقليدية أو مبيعات CRM — أضفها عبر نموذج أو ملف CSV لتظهر بجانب البيانات المتزامنة.",
  "Read-only and private": "قراءة فقط، وخصوصية تامة",
  "We only read ad performance. We never touch campaigns or budgets, and each agency's data is fully separate.":
    "نقرأ أداء الإعلانات فقط. لا نلمس الحملات أو الميزانيات أبدًا، وبيانات كل وكالة منفصلة تمامًا.",
  "How it works": "كيف يعمل",
  "Create your workspace": "أنشئ مساحة عملك",
  "Pick your reporting currency and timezone.": "اختر عملة التقارير والمنطقة الزمنية.",
  "Connect your ad platforms": "اربط منصاتك الإعلانية",
  "One sign-in per platform finds every client account you manage.": "تسجيل دخول واحد لكل منصة يكفي للعثور على كل حسابات العملاء التي تديرها.",
  "Each gets a login to their own always-current dashboard.": "يحصل كل عميل على حساب دخول إلى لوحته المحدّثة دائمًا.",
  "Stop building reports by hand.": "توقّف عن إعداد التقارير يدويًا.",

  // Sign in
  "Welcome back": "مرحبًا بعودتك",
  "Sign in to your agency or client dashboard.": "سجّل الدخول إلى لوحة وكالتك أو لوحة العميل.",
  "That email and password don’t match.": "البريد الإلكتروني وكلمة المرور غير متطابقين.",
  "Packages aren’t used on this site.": "الباقات غير مستخدمة في هذا الموقع.",
  "Too many tries. Wait 15 minutes, then try again.": "محاولات كثيرة. انتظر 15 دقيقة ثم حاول مرة أخرى.",
  "Too many sign-ups from this connection. Try again in an hour.": "عمليات تسجيل كثيرة من هذا الاتصال. حاول مرة أخرى بعد ساعة.",
  Email: "البريد الإلكتروني",
  Password: "كلمة المرور",
  "Signing in…": "جارٍ تسجيل الدخول…",
  "New agency? {link}": "وكالة جديدة؟ {link}",
  "Create a workspace": "أنشئ مساحة عمل",

  // Sign up
  "Step 1 of 2 · Free during beta. No credit card.": "الخطوة 1 من 2 · مجاني خلال الفترة التجريبية. بلا بطاقة ائتمان.",
  "Agency name": "اسم الوكالة",
  "Your name": "اسمك",
  "Work email": "البريد الإلكتروني للعمل",
  "(10+ characters)": "(10 أحرف على الأقل)",
  "Report in": "عملة التقارير",
  Timezone: "المنطقة الزمنية",
  "I agree to the {terms} and {privacy}.": "أوافق على {terms} و{privacy}.",
  "Privacy Policy": "سياسة الخصوصية",
  "Creating…": "جارٍ الإنشاء…",
  "Create workspace": "إنشاء مساحة العمل",
  "Already have an account? {link}": "لديك حساب بالفعل؟ {link}",
  "Please fill in every field.": "يُرجى ملء جميع الحقول.",
  "Enter a valid email address.": "أدخل عنوان بريد إلكتروني صالحًا.",
  "Use a password with at least 10 characters.": "استخدم كلمة مرور من 10 أحرف على الأقل.",
  "Please accept the Terms and Privacy Policy.": "يُرجى الموافقة على الشروط وسياسة الخصوصية.",
  "That email already has an account. Sign in instead.": "هذا البريد الإلكتروني مسجّل بالفعل. سجّل الدخول بدلًا من ذلك.",
  "Something went wrong.": "حدث خطأ ما.",

  // Privacy policy
  "{brand} is operated by {operator} (“we”). This policy explains what data we handle when an agency (“you”) uses {brand} to report on advertising performance, and what we do with it.":
    "يُشغَّل {brand} من قِبل {operator} («نحن»). توضّح هذه السياسة البيانات التي نتعامل معها عندما تستخدم وكالةٌ («أنت») {brand} لإعداد تقارير عن أداء الإعلانات، وما نفعله بتلك البيانات.",
  "What we collect": "ما نجمعه",
  "Account details": "بيانات الحساب",
  "names, email addresses and hashed passwords of the people who log in, and your workspace settings.":
    "أسماء الأشخاص الذين يسجّلون الدخول وعناوين بريدهم الإلكتروني وكلمات مرورهم المُجزّأة (hashed)، وإعدادات مساحة عملك.",
  "Advertising performance data": "بيانات أداء الإعلانات",
  "when you connect Meta, Google Ads, TikTok, Snapchat or Amazon Ads, we read ad account names, currencies, campaign names and daily metrics (spend, impressions, clicks, conversions, conversion value). For Meta we also read each ad’s name, status, format and preview image. We do not read audiences, customer lists or personal data about the people who saw your ads.":
    "عندما تربط Meta أو Google Ads أو TikTok أو Snapchat أو Amazon Ads، نقرأ أسماء الحسابات الإعلانية وعملاتها وأسماء الحملات والمقاييس اليومية (الإنفاق، ومرات الظهور، والنقرات، والتحويلات، وقيمة التحويلات). وبالنسبة إلى Meta نقرأ أيضًا اسم كل إعلان وحالته ونوعه وصورة المعاينة الخاصة به. ولا نقرأ الجماهير أو قوائم العملاء أو أي بيانات شخصية عن الأشخاص الذين شاهدوا إعلاناتك.",
  "Access tokens": "رموز الوصول",
  "the tokens those platforms issue so we can read the data above. They are encrypted at rest (AES-256-GCM).":
    "الرموز التي تصدرها تلك المنصات لنتمكن من قراءة البيانات المذكورة أعلاه، وهي مشفّرة أثناء التخزين (AES-256-GCM).",
  "Data you enter": "البيانات التي تُدخلها",
  "manual entries and CSV imports.": "الإدخالات اليدوية وملفات CSV المستوردة.",
  "Store and delivery orders": "طلبات المتاجر وتطبيقات التوصيل",
  "when you connect an online store or a delivery app, we keep daily totals only: orders, sales, cancellations and refunds. We do not store your customers’ names, contact details or addresses.":
    "عندما تربط متجرًا إلكترونيًا أو تطبيق توصيل، نحتفظ بالإجماليات اليومية فقط: الطلبات والمبيعات والإلغاءات والمبالغ المستردة. ولا نخزّن أسماء عملائك أو بيانات الاتصال بهم أو عناوينهم.",
  "AI questions": "أسئلة الذكاء الاصطناعي",
  "if you use the AI analyst or AI summaries, your question and the figures needed to answer it (such as client and campaign names, results, budgets and notes) are sent through Vercel to an AI model made by Anthropic, only to write the answer.":
    "إذا استخدمت محلل الذكاء الاصطناعي أو ملخصاته، يُرسَل سؤالك والأرقام اللازمة للإجابة عنه (مثل أسماء العملاء والحملات والنتائج والميزانيات والملاحظات) عبر Vercel إلى نموذج ذكاء اصطناعي من Anthropic، لكتابة الإجابة فقط.",
  "The stores and delivery apps you connect, from which we read order totals at your request.": "المتاجر وتطبيقات التوصيل التي تربطها، والتي نقرأ منها إجماليات الطلبات بناءً على طلبك.",
  "Anthropic, whose AI model answers AI questions, only when you use that feature.": "شركة Anthropic، التي يجيب نموذجها عن أسئلة الذكاء الاصطناعي، فقط عند استخدامك لهذه الميزة.",
  "How we use it": "كيف نستخدمها",
  "Only to provide the service: syncing your advertising data, converting currencies, and showing reports to you and to the client logins you create. We do not sell data, use it for advertising, or use it to train AI models. We never create, edit or pause campaigns — access is read-only.":
    "لتقديم الخدمة فقط: مزامنة بياناتك الإعلانية، وتحويل العملات، وعرض التقارير لك ولحسابات دخول العملاء التي تنشئها. لا نبيع البيانات، ولا نستخدمها للإعلان، ولا لتدريب نماذج الذكاء الاصطناعي. ولا ننشئ الحملات أو نعدّلها أو نوقفها مؤقتًا أبدًا — فالوصول للقراءة فقط.",
  "Google user data": "بيانات مستخدمي Google",
  "{brand}’s use and transfer of information received from Google APIs adheres to the {policy}, including the Limited Use requirements. Google Ads data is used only to show you your own reports.":
    "يلتزم {brand} في استخدام المعلومات الواردة من واجهات Google البرمجية (Google APIs) ونقلها بـ{policy}، بما في ذلك متطلبات الاستخدام المحدود (Limited Use). ولا تُستخدم بيانات Google Ads إلا لعرض تقاريرك الخاصة عليك.",
  "Google API Services User Data Policy": "سياسة بيانات المستخدم في خدمات Google API",
  "Who processes it": "من يعالجها",
  "Vercel (application hosting) and Neon (database), which store data on our behalf.":
    "Vercel (استضافة التطبيق) وNeon (قاعدة البيانات)، اللتان تخزّنان البيانات نيابةً عنا.",
  "Meta, Google, TikTok, Snapchat and Amazon, from whom we read data at your request.":
    "Meta وGoogle وTikTok وSnapchat وAmazon، التي نقرأ منها البيانات بناءً على طلبك.",
  "An exchange-rate provider, which receives no personal or advertising data.": "مزوّد لأسعار الصرف، لا يتلقى أي بيانات شخصية أو إعلانية.",
  "Retention and deletion": "الاحتفاظ بالبيانات وحذفها",
  "Data is kept while your workspace exists. Disconnecting a platform deletes its stored token immediately. Deleting your workspace (Settings → Delete workspace) permanently deletes all of its data. See {link} for other ways to ask.":
    "نحتفظ بالبيانات ما دامت مساحة عملك قائمة. ويؤدي إلغاء ربط أي منصة إلى حذف رمزها المخزَّن فورًا. أما حذف مساحة عملك (الإعدادات ← حذف مساحة العمل) فيحذف جميع بياناتها نهائيًا. راجع {link} لمعرفة الطرق الأخرى لطلب الحذف.",
  Security: "الأمان",
  "Traffic is encrypted in transit (HTTPS), tokens are encrypted at rest, and each agency’s data is isolated from every other agency’s.":
    "تُشفَّر البيانات أثناء النقل (HTTPS)، وتُشفَّر الرموز أثناء التخزين، وتُعزَل بيانات كل وكالة عن بيانات جميع الوكالات الأخرى.",
  "Your rights": "حقوقك",
  "You can ask to access, correct, export or delete your data by contacting {contact}.":
    "يمكنك طلب الاطلاع على بياناتك أو تصحيحها أو تصديرها أو حذفها بالتواصل عبر {contact}.",
  Changes: "التغييرات",
  "We’ll update this page and the date above if this policy changes, and tell workspace owners about material changes.":
    "سنحدّث هذه الصفحة والتاريخ أعلاه إذا تغيّرت هذه السياسة، وسنُبلغ مالكي مساحات العمل بأي تغييرات جوهرية.",

  // Terms of service
  "Terms of Service": "شروط الخدمة",
  "These terms apply to your use of {brand}, operated by {operator}. By creating a workspace you agree to them on behalf of your agency.":
    "تنطبق هذه الشروط على استخدامك لـ{brand}، الذي يُشغَّل من قِبل {operator}. وبإنشائك مساحة عمل، فإنك توافق عليها نيابةً عن وكالتك.",
  "The service": "الخدمة",
  "{brand} reads advertising performance data from platforms you connect and shows it in reports to you and to people you invite. It is currently offered free as a beta; features may change and the service is provided “as is”, without guarantees of availability or accuracy.":
    "يقرأ {brand} بيانات أداء الإعلانات من المنصات التي تربطها، ويعرضها في تقارير لك وللأشخاص الذين تدعوهم. تُقدَّم الخدمة حاليًا مجانًا كنسخة تجريبية؛ وقد تتغير الميزات، وتُقدَّم الخدمة «كما هي» دون أي ضمانات بشأن توفرها أو دقتها.",
  "Your responsibilities": "مسؤولياتك",
  "You must be authorised to access every ad account you connect, and to share its data with the client logins you create.":
    "يجب أن تكون مخوَّلًا بالوصول إلى كل حساب إعلاني تربطه، وبمشاركة بياناته مع حسابات دخول العملاء التي تنشئها.",
  "You are responsible for the people you give logins to and for keeping passwords safe.":
    "أنت مسؤول عن الأشخاص الذين تمنحهم حسابات دخول، وعن الحفاظ على سرية كلمات المرور.",
  "You must follow the terms of each advertising platform you connect.": "يجب أن تلتزم بشروط كل منصة إعلانية تربطها.",
  "Don’t misuse the service — no attempts to access other workspaces, overload the system, or reverse-engineer it.":
    "لا تُسئ استخدام الخدمة — فلا محاولات للوصول إلى مساحات عمل أخرى، أو لإثقال النظام، أو لإجراء هندسة عكسية له.",
  "Your data": "بياناتك",
  "You own your data. We process it only to run the service, as described in the {link}. You can delete your workspace at any time.":
    "بياناتك ملكك. نعالجها فقط لتشغيل الخدمة، كما هو موضح في {link}. ويمكنك حذف مساحة عملك في أي وقت.",
  "Numbers and currency conversion": "الأرقام وتحويل العملات",
  "Figures come from the platforms’ reporting APIs and may differ slightly from their own interfaces because of attribution settings, timezones and later revisions. Currency conversion uses published daily rates and is for reporting only.":
    "تأتي الأرقام من واجهات التقارير البرمجية (APIs) الخاصة بالمنصات، وقد تختلف قليلًا عمّا تعرضه واجهات المنصات نفسها بسبب إعدادات الإسناد والمناطق الزمنية والتعديلات اللاحقة. ويعتمد تحويل العملات على أسعار الصرف اليومية المنشورة، وهو لأغراض إعداد التقارير فقط.",
  Liability: "المسؤولية",
  "To the extent the law allows, we are not liable for indirect or consequential losses, or for decisions made based on the reports.":
    "في الحدود التي يسمح بها القانون، لا نتحمل المسؤولية عن الخسائر غير المباشرة أو التبعية، ولا عن القرارات المتخذة بناءً على التقارير.",
  Ending: "إنهاء الاستخدام",
  "You can stop using the service and delete your workspace at any time. We may suspend workspaces that break these terms.":
    "يمكنك التوقف عن استخدام الخدمة وحذف مساحة عملك في أي وقت. وقد نعلّق مساحات العمل التي تخالف هذه الشروط.",
  Contact: "التواصل",
  "Questions: {contact}.": "للاستفسارات: {contact}.",

  // Data deletion
  "Data deletion instructions": "تعليمات حذف البيانات",
  "You can remove the data {brand} holds about you or your ad accounts at any time.":
    "يمكنك في أي وقت إزالة البيانات التي يحتفظ بها {brand} عنك أو عن حساباتك الإعلانية.",
  "Remove one platform’s access": "إلغاء وصول منصة واحدة",
  "In {brand}, open {connections} and click {disconnect}. The stored access token is deleted immediately.":
    "في {brand}، افتح {connections} وانقر {disconnect}. يُحذف رمز الوصول المخزَّن فورًا.",
  Disconnect: "إلغاء الربط",
  "You can also revoke access from the platform itself — for Meta, Settings & privacy → Settings → Business integrations (or Business Settings → Integrations); for Google, myaccount.google.com → Security → Third-party apps; for TikTok and Snapchat, the connected-apps section of their business centres; for Amazon, amazon.com → Your Account → Login with Amazon (or your regional Amazon site).":
    "يمكنك أيضًا إلغاء الوصول من المنصة نفسها — في Meta: الإعدادات والخصوصية ← الإعدادات ← عمليات تكامل الأعمال (أو إعدادات الأعمال ← عمليات التكامل)؛ وفي Google: myaccount.google.com ← الأمان ← تطبيقات الجهات الخارجية؛ وفي TikTok وSnapchat: قسم التطبيقات المرتبطة في مركز الأعمال لكل منهما؛ وفي Amazon: amazon.com ← حسابك ← Login with Amazon (أو موقع Amazon الخاص بمنطقتك).",
  "Delete everything": "حذف كل شيء",
  "The workspace owner can open {path}. This permanently deletes every client, ad account, synced number, manual entry, connection and login in that workspace.":
    "يمكن لمالك مساحة العمل فتح {path}. ويؤدي ذلك إلى الحذف النهائي لكل العملاء والحسابات الإعلانية والأرقام المتزامنة والإدخالات اليدوية وعمليات الربط وحسابات الدخول في مساحة العمل تلك.",
  "Settings → Delete workspace": "الإعدادات ← حذف مساحة العمل",
  "Ask us to delete it": "اطلب منا حذفها",
  "If you can’t sign in, or you saw your data in someone else’s workspace, email {contact} with the email address or ad account ID involved. We confirm and complete deletion within 30 days.":
    "إذا تعذّر عليك تسجيل الدخول، أو رأيت بياناتك في مساحة عمل شخص آخر، فراسلنا على {contact} مع ذكر عنوان البريد الإلكتروني أو معرّف الحساب الإعلاني المعني. نؤكد الحذف ونُتمّه خلال 30 يومًا.",

  // Server action messages: team logins
  "Enter a valid email.": "أدخل بريدًا إلكترونيًا صالحًا.",
  "Pick which client this login can see.": "اختر العميل الذي يمكن لحساب الدخول هذا رؤيته.",
  "That email already has a login.": "لهذا البريد الإلكتروني حساب دخول بالفعل.",
  "Login created. Share these details — the password won't be shown again.": "تم إنشاء حساب الدخول. شارك هذه البيانات — لن تظهر كلمة المرور مرة أخرى.",
  "Login not found.": "حساب الدخول غير موجود.",
  "Only the workspace owner can manage team members.": "مالك مساحة العمل وحده يمكنه إدارة أعضاء الفريق.",
  "New password set. It won't be shown again.": "تم تعيين كلمة مرور جديدة. لن تظهر مرة أخرى.",

  // Server action messages: invoices and billing
  "Tax must be between 0 and 100%.": "يجب أن تكون الضريبة بين 0 و100%.",
  "Payment terms: 0–365 days.": "مدة السداد: من 0 إلى 365 يومًا.",
  "Billing details saved. New invoices use them.": "تم حفظ بيانات الفوترة، وستُستخدم في الفواتير الجديدة.",
  "Pick a month.": "اختر شهرًا.",
  "Created 1 draft invoice. Check them, then mark as sent.": "تم إنشاء مسودة فاتورة واحدة. راجعها، ثم حدّدها كمُرسلة.",
  "Created {n} draft invoices. Check them, then mark as sent.": "مسودات الفواتير التي أُنشئت: {n}. راجعها، ثم حدّدها كمُرسلة.",
  "Nothing new to invoice: every client with fees already has an invoice for that month, or no client has fees set.":
    "لا جديد للفوترة: كل عميل له رسوم لديه فاتورة لذلك الشهر بالفعل، أو لم تُحدَّد رسوم لأي عميل.",
  "Invoice not found.": "الفاتورة غير موجودة.",
  "Only drafts can be edited. Mark it as draft first.": "لا يمكن تعديل إلا المسودات. أرجِعها إلى مسودة أولًا.",
  "Line {n}: needs a description and an amount.": "البند {n}: يحتاج إلى وصف ومبلغ.",
  "Add at least one line.": "أضف بندًا واحدًا على الأقل.",
  "Saved.": "تم الحفظ.",

  // Server action messages: account
  "Morning summary on. It arrives after the daily sync (around 07:00).": "تم تفعيل الملخص الصباحي. يصلك بعد المزامنة اليومية (نحو الساعة 07:00).",
  "Morning summary off.": "تم إيقاف الملخص الصباحي.",
  "Sent to {email}.": "أُرسل إلى {email}.",
  "{error} Use “Preview” to see it meanwhile.": "{error} استخدم «معاينة» لعرضه حتى ذلك الحين.",
  "Email sending isn’t set up yet.": "لم يتم إعداد إرسال البريد الإلكتروني بعد.",
  "Email provider said {status}.": "ردّ مزوّد البريد الإلكتروني بالرمز {status}.",
  "Use at least 10 characters.": "استخدم 10 أحرف على الأقل.",
  "Current password is wrong.": "كلمة المرور الحالية غير صحيحة.",
  "Password changed.": "تم تغيير كلمة المرور.",

  // Server action messages: workspace, design and layouts
  "Workspace name is required.": "اسم مساحة العمل مطلوب.",
  "Pick a currency from the list.": "اختر عملة من القائمة.",
  "Pick a timezone from the list.": "اختر منطقة زمنية من القائمة.",
  "Saved. All amounts are now shown in {currency}.": "تم الحفظ. تُعرض جميع المبالغ الآن بعملة {currency}.",
  "Colour must look like #5b4bf0.": "يجب أن يكون اللون بصيغة مثل #5b4bf0.",
  "Pick a theme.": "اختر سمة.",
  "Logo must be PNG, JPG, WebP or SVG.": "يجب أن يكون الشعار بصيغة PNG أو JPG أو WebP أو SVG.",
  "Logo must be under 300 KB.": "يجب أن يكون حجم الشعار أقل من 300 KB.",
  "Design saved. Your team and client logins now see it.": "تم حفظ التصميم. يراه الآن فريقك وحسابات دخول العملاء.",
  "Design saved. Your own design was switched back to this one; your team and client logins see it too.":
    "تم حفظ التصميم. أُعيد تصميمك الشخصي إلى هذا التصميم، ويراه أيضًا فريقك وحسابات دخول العملاء.",
  "Couldn't read that layout.": "تعذّرت قراءة هذا التخطيط.",
  "Workspace default saved. It applies to everyone who hasn’t customised their own view.":
    "تم حفظ الإعداد الافتراضي لمساحة العمل. ينطبق على كل من لم يخصّص عرضه الخاص.",
  "Saved — this is now your view. Nobody else’s changes.": "تم الحفظ — هذا عرضك الآن. لا يتغيّر عرض أي شخص آخر.",
  "Client not found.": "العميل غير موجود.",
  "Saved as {name}’s default. Their logins see it unless they’ve saved their own view.":
    "تم الحفظ كإعداد افتراضي لـ{name}. تراه حسابات الدخول الخاصة به ما لم يحفظ أصحابها عرضهم الخاص.",
  "This client now uses the workspace default.": "يستخدم هذا العميل الآن الإعداد الافتراضي لمساحة العمل.",
  "Back to the workspace default. Reopen Customize to see it.": "تمت العودة إلى الإعداد الافتراضي لمساحة العمل. أعد فتح «تخصيص» لرؤيته.",
  "Saved — this is your design. Nobody else’s changes.": "تم الحفظ — هذا تصميمك. لا يتغيّر تصميم أي شخص آخر.",
  "Back to the agency’s design.": "تمت العودة إلى تصميم الوكالة.",
  "Only the workspace owner can delete it.": "لا يمكن حذف مساحة العمل إلا لمالكها.",
  "Type “{name}” exactly to confirm.": "اكتب «{name}» كما هو تمامًا للتأكيد.",

  // Server action messages: manual data and CSV import
  "Added. It's included in every report straight away.": "تمت الإضافة، وستظهر في كل التقارير فورًا.",
  "Choose a CSV file first.": "اختر ملف CSV أولًا.",
  "That file is over 2 MB. Split it into smaller files.": "حجم هذا الملف يتجاوز 2 MB. قسّمه إلى ملفات أصغر.",
  "Imported 1 row, skipped {skipped}.": "تم استيراد صف واحد، وتخطّي {skipped}.",
  "Imported {n} rows, skipped {skipped}.": "الصفوف المستوردة: {n}، والمتخطّاة: {skipped}.",
  "Imported 1 row.": "تم استيراد صف واحد.",
  "Imported {n} rows.": "الصفوف المستوردة: {n}.",
  // Messages from src/lib/manual.ts, translated in actions.ts via tr()
  "Row {n}: {problem}": "الصف {n}: {problem}",
  "client is empty.": "خانة العميل فارغة.",
  "Channel is required.": "القناة مطلوبة.",
  "Dates must be YYYY-MM-DD.": "يجب أن تكون التواريخ بصيغة YYYY-MM-DD.",
  "End date is before start date.": "تاريخ الانتهاء يسبق تاريخ البدء.",
  "Entries can cover at most a year.": "لا يمكن أن يغطي الإدخال أكثر من سنة.",
  "{field} must be a positive number.": "يجب أن تكون قيمة «{field}» رقمًا موجبًا.",
  spend: "الإنفاق",
  impressions: "مرات الظهور",
  clicks: "النقرات",
  leads: "العملاء المحتملون",
  purchases: "المشتريات",
  messages: "الرسائل",
  revenue: "الإيرادات",
  "Currency must be a 3-letter code like EGP.": "يجب أن تكون العملة رمزًا من 3 أحرف مثل EGP.",
  "The file has no data rows.": "لا يحتوي الملف على صفوف بيانات.",
  "The first row must include at least: date, client, channel.": "يجب أن يتضمن الصف الأول على الأقل: date وclient وchannel.",

  // Server action messages: chart notes and client settings
  "Pick a date.": "اختر تاريخًا.",
  "Write the note.": "اكتب الملاحظة.",
  "Unknown client.": "عميل غير معروف.",
  "Note added to the chart.": "تمت إضافة الملاحظة إلى الرسم البياني.",
  "Use positive numbers only.": "استخدم أرقامًا موجبة فقط.",
  "Fee percent can’t be over 100.": "لا يمكن أن تتجاوز نسبة الرسوم 100.",
  "WhatsApp number: digits with country code, e.g. 201001234567.": "رقم WhatsApp: أرقام مع رمز الدولة، مثل 201001234567.",
  "Saved {name}’s settings.": "تم حفظ إعدادات {name}.",
} satisfies Dict;
