# خريطة مشروع Fortnite-agent (الأساس: commit e62fbfb0)

الموقع ثابت على GitHub Pages ومعه Cloudflare Worker. كل المسارات تحت `Fortnite-Ai-Agent-GitHub-Cloudflare/` ما عدا `.github/`.

## الواجهة
| الملف | الوظيفة |
|---|---|
| index.html | الهيكل، سياسة CSP، ترتيب تحميل السكربتات (رقم `?v=` يتغير مع كل تعديل) |
| config.js | عنوان الـ Worker، نسخة فورتنايت، روابط قاعدة البيانات |
| app.js | الشات، التنقل، الجلسة، `searchDatabase` |
| tools.js | البحث اليدوي، كروت النتائج، JSON / References / Download / UEFN، الكوزمتكس، IDs، الأجهزة |
| preview.js | عرض الصورة والـ3D والصوت |
| auth.js, i18n.js | تسجيل الدخول، الترجمة |
| fnaa-v101.js/css, style.css | إضافات وتنسيق |

## البحث والتصنيف
| الملف | الوظيفة |
|---|---|
| database-worker.js | تحميل الشظايا والترتيب والفلترة |
| asset-diagnosis.js | تحديد نوع الملف (الوسوم) من المسار أو JSON |
| asset-filters.js | قواعد Type / Mode / Advanced ووسوم المكان |
| error-codes.js | أكواد الأخطاء؛ التفاصيل بـ FNAAErrors.lookup |
| database/index-v1/ | فهرس مقسم؛ يبنيه build_database.py |
| sync_fortnite_*.py | تحديث البيانات |

## محرك NovaSparx (داخل المتصفح)
| الملف | الوظيفة |
|---|---|
| novasparx-texture-runtime.js | تشغيل WASM للصور والمجسمات والصوت |
| novasparx-browser-transport.js | bootstrap وطلبات Range |
| novasparx-associations.js | الربط بين الملفات، قدرات كل نوع، جلب JSON |
| novasparx-core / renderer / exporter / layers | النواة، رسم 3D، التصدير |
| novasparx-random-access / local-parser / browser-guard | قراءة جزئية، تحليل محلي، حماية الذاكرة |
| .github/runtime/*.tar.gz | WASM مترجم (مصدره ريبو E8uc/NovaSparx)، مثبت بـ SHA-256 |
| .github/browser-data/ | فهارس مواقع الملفات (42.30) |

## الخلفية والنشر
- cloudflare-worker/worker.js: الحساب، الشات، الصور، `/nova-edge/*`. يُنشر بـ wrangler.
- cloudflare-autolink/: Worker منفصل.
- .github/scripts/: assemble-site.py يجمع الموقع، publish-pages.py ينشره.
- الاختبارات: `*.selftest.mjs` بـ node، و `*.browser.test.mjs` تحتاج Playwright.

## مسار الطلبات الخارجية
- JSON: tools.js / associations → Worker `/nova-edge/export` → Dilly
- الصور و3D: WASM → Worker `/nova-edge/aes` (مفاتيح) و `/nova-edge/range` (بيانات)
