# پلانی هەنگاو بە هەنگاو — شەوی پردی دەلال

هەر هەنگاوێک: جێبەجێکردن → پشکنین (node --check + build + ١٠٠ agent) → commit → push → هەنگاوی داهاتوو.

## قۆناغ A — شەوی زاخۆ (ئەتمۆسفێر)
- [x] **S1 — ئاسمانی شەو**: uniformi `night` لە sky shader: مانگ + ئەستێرە + تاریکی شین؛ خۆر→نووری مانگ (شین)، fog ـی شەوانە، hemisphere ـە کەمە
- [x] **S2 — باران**: سیستەمی باران (LineSegments ـی خێرا)، تەنها لە ئاستی مامناوەند+، لەگەڵ دەنگی وەرزان
- [x] **S3 — مەشخەڵ و ئاگر**: ٣ پشکیە لە کەنار ڕووبار + ئەشکەنجەی مەشخەڵ لەسەر پرد، quarks ـی هەنگی و دووکەڵ

## قۆناغ B — UI/UX
- [x] **S4 — مینیوی 3D و HUD**: مینیوی کانڤاس (خاڵی یاریکەر/دوژمن + پرد)، ڕەنگی نوێی HUD
- [x] **S5 — فێرکاری**: ئۆڤەرلای ٤ ئامۆژگاری (کلیک=W، WASD=جوڵان، RMB=بەرگری، F=لێدان) — یەکەم جار

## قۆناغ C — یاری
- [x] **S6 — ٤ دوژمن + سەرۆک**: `brawler` وەک چوارەم؛ لە گەڕ ٥+ سەرۆک (تەندروستی ×٢.٢، هێرشی زیاتر، قەبارە ×١.٠٨)
- [x] **S7 — کامێرای کوشتن**: slowmo ـی درێژتر + وێنەی شین لە کاتی مردن
- [ ] **S8 — تەواوکردن**: PLAN.md نوێ بکەرەوە، fleet ـی ١٠٠ agent کۆتایی، push ـی کۆتایی

- [x] **S9 — پاکێجی Continuum-style**: god rays ـی مانگ (GodRaysEffect)، ڕێگای نوری مانگ لەسەر خابوور، mist ـی زەوی، زەوی تەڕ بە باران
- [x] **S10 — ڕەندەری realistic (لە ڕیپۆی Threejs-realistic-rendering + N8AO/realism-effects)**: N8AO/GTAO (سێبەری پەیوەندی)، سێبەری نەرمی VSM، HDR environment بە PMREM لە ئاسمانی خۆمان (dusk+night)، normal maps ـی procedural بۆ کۆبڵ و بەرد
- [x] **S11 — مەپی super realistic بۆ زاخۆ (لە سێرچی ڕیپۆی terrain/water/grass)**: heightfield terrain بە fbm + vertex colors (Elderwood/three-terrain)، ئاوی three.js Water بە ڕەنگدانەوە + sun/moon glints (WaterThreeJS)، گیا GPU-instanced ٥٤٠٠ + قامیش ٧٥٠ بە wind لە vertex shader (GrassSystemThreeJS)، درەختی چنار بە leaf cards، دیوارە قەڵاکە لابرا لە زاخۆ (سەرەتای سروشتی کراوە)

## پێوەرەکانی هەر هەنگاوێک
1. `node --check` بۆ هەموو فایلە دەستکاریکراوەکان
2. `npm run build` سەرکەوتوو
3. fleet ـی ١٠٠ agent بەبێ error
4. commit + push بۆ `arena/d20dd853-sword-of-war`
