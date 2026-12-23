export type GuideChapterId =
  | 'search'
  | 'details'
  | 'explore'
  | 'library'
  | 'contribute';

export interface GuideStepDefinition {
  id: string;
  numberLabel: string;
  title: string;
  description: string;
  durationMs: number;
}

export interface GuideChapterDefinition {
  id: GuideChapterId;
  indexLabel: string;
  shortTitle: string;
  title: string;
  summary: string;
  audience: string;
  ctaLabel: string;
  ctaTo: string;
  secondaryCtaLabel?: string;
  secondaryCtaTo?: string;
  steps: [GuideStepDefinition, GuideStepDefinition, GuideStepDefinition];
}

export const GUIDE_CHAPTERS: readonly GuideChapterDefinition[] = [
  {
    id: 'search',
    indexLabel: '۰۱',
    shortTitle: 'جست‌وجو و فیلترها',
    title: 'جست‌وجو و کشف نمایشنامه',
    summary:
      'با جست‌وجوی سریع، فیلترهای اجرایی و خروجی پژوهشی، در چند ثانیه به نمایشنامهٔ مناسب برسید.',
    audience: 'خوانندگان، کارگردانان و پژوهشگران',
    ctaLabel: 'امتحان در کاتالوگ آثار',
    ctaTo: '/works',
    steps: [
      {
        id: 'search-query',
        numberLabel: '۱',
        title: 'جست‌وجوی هوشمند و دسترسی سریع',
        description:
          'نام نمایشنامه (فارسی یا لاتین)، نویسنده، مترجم، ناشر یا شابک را بنویسید یا از هر صفحه با کلید میان‌بر جست‌وجوی سریع، میان آثار و پدیدآورندگان بگردید.',
        durationMs: 6000,
      },
      {
        id: 'search-filters',
        numberLabel: '۲',
        title: 'فیلترهای دقیق اجرایی و موضوعی',
        description:
          'فهرست را بر پایهٔ تعداد و جنسیت بازیگران، تک‌گویی، مدت اجرا، سال نگارش یا چاپ، برچسب‌های موضوعی و گروه‌بندی نسخه‌ها محدودتر کنید.',
        durationMs: 6500,
      },
      {
        id: 'search-export',
        numberLabel: '۳',
        title: 'اشتراک‌گذاری پیوند و خروجی پژوهشی',
        description:
          'نشانی هر جست‌وجوی فیلترشده قابل ذخیره و اشتراک است و می‌توانید نتیجهٔ جست‌وجو را برای تحلیل یا آرشیو با قالب CSV یا JSON دریافت کنید.',
        durationMs: 6000,
      },
    ],
  },
  {
    id: 'details',
    indexLabel: '۰۲',
    shortTitle: 'اثر، کتاب و مقایسه',
    title: 'صفحهٔ اثر، کتاب‌ها و مقایسهٔ نسخه‌ها',
    summary:
      'ساختار کتاب‌شناختی هر نمایشنامه، پیوند کتاب‌های مجموعه‌ای و تفاوت ترجمه‌ها را یکجا بررسی کنید.',
    audience: 'پژوهشگران، دراماتورژها و دانشجویان',
    ctaLabel: 'مرور آثار و نسخه‌ها',
    ctaTo: '/works',
    steps: [
      {
        id: 'details-card',
        numberLabel: '۱',
        title: 'خواندن کارت نمایشنامه و باز کردن جزئیات',
        description:
          'هر کارت سه لایه اطلاعات روشن دارد: عنوان فارسی و اصلی، پدیدآورندگان و ناشر، و خلاصهٔ اجرایی. با یک کلیک نسخه‌های دیگر و ترکیب بازیگران را ببینید.',
        durationMs: 6200,
      },
      {
        id: 'details-book',
        numberLabel: '۲',
        title: 'صفحهٔ کتاب، مجموعه‌ها و استناد آماده',
        description:
          'نمایشنامه‌های چاپ‌شده در یک کتاب مجموعه‌ای (آنتولوژی) به صفحهٔ واحد کتاب پیوند می‌خورند و الگوی استناد کتاب‌شناختی با یک کلیک کپی می‌شود.',
        durationMs: 6200,
      },
      {
        id: 'details-compare',
        numberLabel: '۳',
        title: 'مقایسهٔ کنار همِ ترجمه‌ها و چاپ‌ها',
        description:
          'چند ترجمه یا چاپ یک نمایشنامه را کنار هم بگذارید تا مترجم، ناشر، سال چاپ، تعداد صفحات و یادداشت نسخه را بی‌دردسر بسنجید.',
        durationMs: 6500,
      },
    ],
  },
  {
    id: 'explore',
    indexLabel: '۰۳',
    shortTitle: 'پدیدآورندگان و آمار',
    title: 'پدیدآورندگان، ناشران، فهرست‌ها و آمار',
    summary:
      'کارنامهٔ چندنقشهٔ هنرمندان، کاتالوگ ناشران، فهرست‌های موضوعی و نمای کلان آمار تئاتر را بکاوید.',
    audience: 'علاقه‌مندان، برنامه‌ریزان و پژوهشگران',
    ctaLabel: 'مشاهدهٔ پدیدآورندگان',
    ctaTo: '/people',
    secondaryCtaLabel: 'آمار کاتالوگ',
    secondaryCtaTo: '/stats',
    steps: [
      {
        id: 'explore-person',
        numberLabel: '۱',
        title: 'نمایهٔ یکپارچهٔ پدیدآورنده',
        description:
          'همهٔ آثار یک هنرمند در نقش‌های نمایشنامه‌نویس، مترجم و کارگردان در یک صفحه گرد هم می‌آیند تا تصویر کاملی از کارنامهٔ او ببینید.',
        durationMs: 6000,
      },
      {
        id: 'explore-lists',
        numberLabel: '۲',
        title: 'کاتالوگ ناشران و فهرست‌های برگزیده',
        description:
          'در صفحهٔ ناشران، مجموعهٔ چاپ‌شدهٔ هر نشر را ببینید و در فهرست‌های موضوعی، دسته‌بندی‌های آماده مانند تک‌گویی‌ها یا آثار کم‌بازیگر را بیابید.',
        durationMs: 6200,
      },
      {
        id: 'explore-stats',
        numberLabel: '۳',
        title: 'آمار و روندهای انتشار نمایشنامه',
        description:
          'بخش آمار کاتالوگ تصویر روشنی از روند انتشار در دهه‌های گوناگون، نسبت تألیف به ترجمه و توزیع تعداد بازیگران ارائه می‌دهد.',
        durationMs: 6000,
      },
    ],
  },
  {
    id: 'library',
    indexLabel: '۰۴',
    shortTitle: 'کتابخانه و امانت',
    title: 'کتابخانهٔ شخصی، آمار مطالعه و امانت کتاب',
    summary:
      'مطالعات خود را با تاریخ شمسی و برچسب شخصی ثبت کنید و نسخه‌های چاپی خود را امن به امانت بگذارید.',
    audience: 'اعضای پایگاه و خوانندگان پیگیر',
    ctaLabel: 'ورود به کتابخانهٔ شخصی',
    ctaTo: '/library',
    steps: [
      {
        id: 'library-shelf',
        numberLabel: '۱',
        title: 'قفسه‌های مطالعه، برچسب‌ها و تاریخ شمسی',
        description:
          'هر نمایشنامه را در قفسهٔ «در فهرست»، «در حال خواندن» یا «خوانده‌شده» بگذارید، برچسب دلخواه بزنید و تاریخ مطالعه را به شمسی ثبت کنید.',
        durationMs: 6200,
      },
      {
        id: 'library-profile',
        numberLabel: '۲',
        title: 'آمار فردی و نمایهٔ عمومی اختیاری',
        description:
          'کارنامهٔ خوانش خود را در نمودارهای سالانه ببینید و در صورت تمایل، نمایهٔ عمومی خواننده را فعال کنید تا فهرست مطالعاتتان با دیگران به اشتراک گذاشته شود.',
        durationMs: 6200,
      },
      {
        id: 'library-lending',
        numberLabel: '۳',
        title: 'مالکیت نسخه و امانت با حفظ حریم خصوصی',
        description:
          'نسخه‌های چاپی موجود در کتابخانهٔ خود را «موجود برای امانت» علامت بزنید. درخواست امانت اعضا بدون نمایش عمومی ایمیل یا شمارهٔ تماس شما انجام می‌شود.',
        durationMs: 6500,
      },
    ],
  },
  {
    id: 'contribute',
    indexLabel: '۰۵',
    shortTitle: 'مشارکت و ۳ فاز',
    title: 'مشارکت و سه فاز نمایشنامه‌ها',
    summary:
      'از ثبت کتاب‌های چاپی تا آثار اجراشدهٔ چاپ‌نشده و متون اجرانشده با نمونهٔ PDF و ارتباط امن با نویسنده.',
    audience: 'نمایشنامه‌نویسان، مترجمان و مشارکت‌کنندگان',
    ctaLabel: 'ثبت اثر جدید',
    ctaTo: '/submit',
    secondaryCtaLabel: 'دربارهٔ پایگاه',
    secondaryCtaTo: '/about',
    steps: [
      {
        id: 'contribute-phase1',
        numberLabel: '۱',
        title: 'فاز ۱: نمایشنامهٔ چاپی، کتاب و اصلاح اطلاعات',
        description:
          'نمایشنامه‌ها و کتاب‌های چاپ‌شده را با مشخصات ناشر، سال چاپ و شابک ثبت کنید یا برای رکوردهای موجود پیشنهاد اصلاح بفرستید تا ویراستاران بررسی کنند.',
        durationMs: 6200,
      },
      {
        id: 'contribute-phase2',
        numberLabel: '۲',
        title: 'فاز ۲: نمایشنامه‌های اجراشدهٔ چاپ‌نشده',
        description:
          'آثاری که روی صحنه رفته‌اند اما چاپ نشده‌اند، همراه با سابقهٔ اجرا (کارگردان، سالن، سال و ترکیب بازیگران) مستقیماً در فهرست ثبت و مستند می‌شوند.',
        durationMs: 6500,
      },
      {
        id: 'contribute-phase3',
        numberLabel: '۳',
        title: 'فاز ۳: متون اجرانشده، فایل نمونهٔ PDF و ارتباط امن',
        description:
          'نویسندگان می‌توانند متن اجرانشدهٔ خود را با توضیحات تکمیلی، خلاصه یا فایل نمونهٔ PDF و نشان تأیید هویت منتشر کنند و پیام کارگردانان را از مسیر ارتباط امن، بی‌افشای ایمیل، دریافت کنند.',
        durationMs: 6800,
      },
    ],
  },
] as const;

export interface GuidePlaybackState {
  chapterIndex: number;
  stepIndex: number;
  isPlaying: boolean;
  isCompleted: boolean;
  hasUserInteracted: boolean;
  resetCounter: number;
}

export type GuidePlaybackAction =
  | { type: 'SELECT_CHAPTER'; chapterIndex: number; pause?: boolean }
  | { type: 'SELECT_STEP'; stepIndex: number; pause?: boolean }
  | { type: 'NEXT_STEP'; autoAdvance?: boolean }
  | { type: 'PREV_STEP' }
  | { type: 'TOGGLE_PLAY' }
  | { type: 'PAUSE'; byUserInteraction?: boolean }
  | { type: 'PLAY' }
  | { type: 'RESET_CHAPTER' }
  | { type: 'REPLAY_ALL' };

export const TOTAL_GUIDE_CHAPTERS = GUIDE_CHAPTERS.length;
export const TOTAL_GUIDE_STEPS = GUIDE_CHAPTERS.reduce(
  (sum, chapter) => sum + chapter.steps.length,
  0
);

export function clampChapterIndex(index: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(GUIDE_CHAPTERS.length - 1, Math.trunc(index)));
}

export function clampStepIndex(chapterIndex: number, stepIndex: number): number {
  const safeChapter = GUIDE_CHAPTERS[clampChapterIndex(chapterIndex)];
  if (!Number.isFinite(stepIndex)) return 0;
  return Math.max(0, Math.min(safeChapter.steps.length - 1, Math.trunc(stepIndex)));
}

export function resolveChapterIndexFromQuery(param: string | null | undefined): number {
  if (!param) return 0;
  const normalized = param.trim().toLowerCase();
  const idx = GUIDE_CHAPTERS.findIndex((chapter) => chapter.id === normalized);
  return idx >= 0 ? idx : 0;
}

export function getChapterIdByIndex(index: number): GuideChapterId {
  return GUIDE_CHAPTERS[clampChapterIndex(index)].id;
}

export function createInitialGuideState(options: {
  initialChapterIndex?: number;
  prefersReducedMotion?: boolean;
} = {}): GuidePlaybackState {
  return {
    chapterIndex: clampChapterIndex(options.initialChapterIndex ?? 0),
    stepIndex: 0,
    isPlaying: !options.prefersReducedMotion,
    isCompleted: false,
    hasUserInteracted: false,
    resetCounter: 0,
  };
}

export function guidePlaybackReducer(
  state: GuidePlaybackState,
  action: GuidePlaybackAction
): GuidePlaybackState {
  switch (action.type) {
    case 'SELECT_CHAPTER': {
      const nextChapter = clampChapterIndex(action.chapterIndex);
      return {
        ...state,
        chapterIndex: nextChapter,
        stepIndex: 0,
        isCompleted: false,
        isPlaying: action.pause ? false : state.isPlaying,
        resetCounter: state.resetCounter + 1,
      };
    }

    case 'SELECT_STEP': {
      const nextStep = clampStepIndex(state.chapterIndex, action.stepIndex);
      return {
        ...state,
        stepIndex: nextStep,
        isCompleted: false,
        isPlaying: action.pause ? false : state.isPlaying,
        resetCounter: state.resetCounter + 1,
      };
    }

    case 'NEXT_STEP': {
      const currentChapter = GUIDE_CHAPTERS[state.chapterIndex];
      const hasNextStepInChapter = state.stepIndex < currentChapter.steps.length - 1;
      if (hasNextStepInChapter) {
        return {
          ...state,
          stepIndex: state.stepIndex + 1,
          isCompleted: false,
        };
      }

      const hasNextChapter = state.chapterIndex < GUIDE_CHAPTERS.length - 1;
      if (hasNextChapter) {
        return {
          ...state,
          chapterIndex: state.chapterIndex + 1,
          stepIndex: 0,
          isCompleted: false,
        };
      }

      // Reached final step of final chapter: stop gracefully instead of jarring loop
      return {
        ...state,
        isPlaying: false,
        isCompleted: true,
      };
    }

    case 'PREV_STEP': {
      if (state.stepIndex > 0) {
        return {
          ...state,
          stepIndex: state.stepIndex - 1,
          isCompleted: false,
        };
      }

      if (state.chapterIndex > 0) {
        const prevChapterIndex = state.chapterIndex - 1;
        const prevChapterLastStep = GUIDE_CHAPTERS[prevChapterIndex].steps.length - 1;
        return {
          ...state,
          chapterIndex: prevChapterIndex,
          stepIndex: prevChapterLastStep,
          isCompleted: false,
        };
      }

      return state;
    }

    case 'TOGGLE_PLAY': {
      if (state.isCompleted) {
        return {
          ...state,
          chapterIndex: 0,
          stepIndex: 0,
          isPlaying: true,
          isCompleted: false,
          resetCounter: state.resetCounter + 1,
        };
      }
      return {
        ...state,
        isPlaying: !state.isPlaying,
      };
    }

    case 'PLAY': {
      if (state.isCompleted) {
        return {
          ...state,
          chapterIndex: 0,
          stepIndex: 0,
          isPlaying: true,
          isCompleted: false,
          resetCounter: state.resetCounter + 1,
        };
      }
      return {
        ...state,
        isPlaying: true,
      };
    }

    case 'PAUSE': {
      return {
        ...state,
        isPlaying: false,
        hasUserInteracted: action.byUserInteraction ? true : state.hasUserInteracted,
      };
    }

    case 'RESET_CHAPTER': {
      return {
        ...state,
        stepIndex: 0,
        isCompleted: false,
        hasUserInteracted: false,
        resetCounter: state.resetCounter + 1,
      };
    }

    case 'REPLAY_ALL': {
      return {
        ...state,
        chapterIndex: 0,
        stepIndex: 0,
        isPlaying: true,
        isCompleted: false,
        hasUserInteracted: false,
        resetCounter: state.resetCounter + 1,
      };
    }

    default:
      return state;
  }
}

export function getGlobalStepPosition(chapterIndex: number, stepIndex: number): {
  current: number;
  total: number;
  percent: number;
} {
  const safeChapter = clampChapterIndex(chapterIndex);
  const safeStep = clampStepIndex(safeChapter, stepIndex);
  let before = 0;
  for (let i = 0; i < safeChapter; i += 1) {
    before += GUIDE_CHAPTERS[i].steps.length;
  }
  const current = before + safeStep + 1;
  const percent = Math.round((current / TOTAL_GUIDE_STEPS) * 100);
  return {
    current,
    total: TOTAL_GUIDE_STEPS,
    percent,
  };
}
