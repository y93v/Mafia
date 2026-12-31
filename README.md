# مافيا — القرية الملعونة | MAFIA +18 (React + TypeScript + Three.js + Firebase)

نسخة مطوّرة ومهيكلة بالكامل مع الحفاظ على الهوية الحمراء القوطية والبورتريهات المرسومة.

## المعمارية والتقنيات

| التقنية | الدور في المشروع |
| --- | --- |
| **React 19 + TypeScript + Vite** | واجهات اللعبة المنظمة ونظام الحالة والأنواع الصارمة (`src/screens/`, `src/components/`, `src/hooks/`) |
| **Tailwind CSS v4 + Custom Horror CSS** | الهوية الحمراء الدموية، البطاقات الزجاجية، قفص الاتهام، والتجاوب مع الجوال (`src/styles/horror.css`) |
| **Three.js + WebGL** | خلفية القصر المسكون ثلاثية الأبعاد والزومبي والبرق المتشعب والمطر (`HorrorBackdropScene.tsx`)، بطاقة الدور ثلاثية الأبعاد (`RoleCard3D.tsx`)، ومذبح الطقوس والقفص ثلاثي الأبعاد (`RitualTable3D.tsx`) |
| **Framer Motion** | انتقالات الشاشات، إغلاق وفتح الجفون الليلية، مسرح الجريمة، الإشعارات، والنوافذ |
| **Web Audio API** | محرك رعب صوتي كامل بدون ملفات خارجية (موسيقى حسب المرحلة، رعد، نبض قلب، أجراس، مطرقة، راوٍ ناطق) |
| **Firebase Auth + Firestore** | الغرف الأونلاين، التزامن اللحظي، البوتات، حماية القيادة، وقواعد الأمان (`firestore.rules`) |
| **Firebase Cloud Functions (جاهزة لخطة Blaze)** | مجلد `functions/` مجهّز بـ TypeScript لمنطق السيرفر المضاد للغش عند الترقية من Spark إلى Blaze |

## التشغيل المحلي والبناء

```bash
npm install
npm run dev
npm run build
```

## النشر على GitHub Pages

بعد دمج الفرع إلى `main`، فعّل في إعدادات المستودع **Settings → Pages → Source: GitHub Actions** ليقوم ملف `.github/workflows/deploy.yml` بالبناء والنشر تلقائيًا.
