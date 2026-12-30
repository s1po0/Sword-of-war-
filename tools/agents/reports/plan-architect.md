# 🗺️ Master Plan Architect — ڕاپۆرتی agent

> **پەیوەندیکردن:** Master planning architect, technical educator, and ruthless plan critic who specializes in deep architectural teaching, Red Teaming / risk critique, and crafting comprehensive Implementation Plans in Markdown with ZERO code execution.
> **Task:** Parse PLAN.md checkboxes for real progress % and name the critical path
> **Persona source:** `.claude/agents/specialized-master-plan-architect.md` (10,582 bytes) · **Mode:** real tools, rule brain

## 🗺️ Real plan progress (parsed from PLAN.md)

- تەواوکراو: **13/25** (52%)
- ماوە: **12**

**٨ هەنگاوی داهاتوو:**
- 1. ٣.٢ بەراورد لەگەڵ Rapier لەسەر مۆبایل (fps، جێگیری، قەبارەی داگرتن)
- 2. ٣.٣ ئەگەر باشتر بوو: گواستنەوەی شەڕ، برین، کەوتن و هەستانەوە
- 3. ٢–٣ دوژمن لە یەک کاتدا (Recast Crowd)
- 4. ٣٠+ fps لەسەر مۆبایلی ڕاستەقینە (چاوەڕێی تاقیکردنەوە)، هەنگاو بە IK
- 5. 0. تاقیکردنەوەی خێرایی (WebGL و WebGPU) لەسەر مۆبایل
- 6. 1. پردی دەلال (٥ کەوانە)، ئاسمان، چیا، خابوور
- 7. 2. مەشخەڵ، تەم، باران، ڕەنگکاری (٣٠ fps)
- 8. 3. UI و UX نوێ: مینیوی 3D، HUD، کۆنترۆڵ، فێرکاری

## 🎯 Critical path (persona judgment)

- **تاقیکردنەوەی خێرایی لە مۆبایل** (بەند 0) پێش هەموو شتێک — `castle_fort.glb` بە 16 MB خۆی داواکاری 3D ـەکە دەشکێنێت
- پاشان پردی دەلال (بەند 1-2)، چونکە هەموو بەندەکانی تر لەسەر ئەو دیمەنە بینا دەبن
- دوژمنەکان و دەنگ لە کۆتایی — بەبێ ئەدای باش، هیچ مانایەکنیان

---
*Agent `plan-architect` — خۆکار، worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*