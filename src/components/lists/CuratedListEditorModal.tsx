import React, { useState } from 'react';
import { Link2, Sparkles, ListChecks, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../ui/Modal';
import {
  CURATED_LIST_CATEGORY_OPTIONS,
  createCuratedList,
  parseListFiltersFromCatalogUrl,
  summarizeListFilterParams,
  updateCuratedList,
  type CuratedList,
  type CuratedListCategory,
  type CuratedListFilterParams,
  type CuratedListType,
} from '../../utils/curatedLists';
import { PUBLICATION_STATUS_OPTIONS, SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';
import { SORT_OPTIONS, type SortOption } from '../../hooks/useSearch';
import { parseFlexibleDigits } from '../../utils/bilingual';
import { standardizePersianSpelling } from '../../utils/textUtils';

interface CuratedListEditorModalProps {
  existingList?: CuratedList | null;
  userId?: string | null;
  onClose: () => void;
  onSaved: (saved: CuratedList) => void;
}

const INPUT_CLASS =
  'w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-xl border border-border-strong bg-surface dark:bg-canvas/65 text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20';

function slugifyHint(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export default function CuratedListEditorModal({
  existingList = null,
  userId = null,
  onClose,
  onSaved,
}: CuratedListEditorModalProps) {
  const isEditing = Boolean(existingList && !existingList.is_fallback);

  const [title, setTitle] = useState(existingList?.title || '');
  const [slug, setSlug] = useState(existingList?.slug || '');
  const [subtitle, setSubtitle] = useState(existingList?.subtitle || '');
  const [description, setDescription] = useState(existingList?.description || '');
  const [category, setCategory] = useState<CuratedListCategory>(existingList?.category || 'editorial');
  const [listType, setListType] = useState<CuratedListType>(existingList?.list_type || 'editorial');
  const [isPublished, setIsPublished] = useState(existingList ? existingList.is_published : true);
  const [isFeatured, setIsFeatured] = useState(existingList ? existingList.is_featured : false);
  const [displayOrder, setDisplayOrder] = useState(
    existingList ? String(existingList.display_order) : '100'
  );
  const [filterParams, setFilterParams] = useState<CuratedListFilterParams>(
    existingList?.filter_params || {}
  );
  const [catalogUrlInput, setCatalogUrlInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const updateFilter = <K extends keyof CuratedListFilterParams>(
    key: K,
    value: CuratedListFilterParams[K] | '' | undefined
  ) => {
    setFilterParams((prev) => {
      const next = { ...prev };
      if (value === undefined || value === '' || value === 'all') {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
  };

  const handleImportFromUrl = () => {
    const parsed = parseListFiltersFromCatalogUrl(catalogUrlInput);
    if (Object.keys(parsed).length === 0) {
      toast.error('فیلتر معتبری در نشانی واردشده پیدا نشد.');
      return;
    }
    setFilterParams(parsed);
    toast.success('فیلترها از نشانی کاتالوگ استخراج شد.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanTitle = standardizePersianSpelling(title);
    const cleanSlug = slugifyHint(slug);
    if (cleanTitle.length < 2) {
      setError('عنوان فهرست باید حداقل ۲ حرف باشد.');
      return;
    }
    if (!/^[a-z0-9][a-z0-9-]{1,98}[a-z0-9]$/.test(cleanSlug)) {
      setError('نشانی (slug) باید فقط شامل حروف انگلیسی کوچک، عدد و خط تیره (حداقل ۳ کاراکتر) باشد.');
      return;
    }
    if (listType === 'dynamic' && Object.keys(filterParams).length === 0) {
      setError('برای فهرست پویا حداقل یک فیلتر انتخاب کنید یا نشانی فیلترشدهٔ کاتالوگ را وارد نمایید.');
      return;
    }

    const orderNum = parseInt(parseFlexibleDigits(displayOrder), 10);
    const payload = {
      title: cleanTitle,
      slug: cleanSlug,
      subtitle: standardizePersianSpelling(subtitle) || null,
      description: standardizePersianSpelling(description) || null,
      category,
      list_type: listType,
      filter_params: listType === 'dynamic' ? filterParams : {},
      is_published: isPublished,
      is_featured: isFeatured,
      display_order: Number.isNaN(orderNum) ? 100 : orderNum,
    };

    setSaving(true);
    try {
      const saved =
        isEditing && existingList
          ? await updateCuratedList(existingList.id, payload)
          : await createCuratedList(payload, userId);
      toast.success(isEditing ? 'فهرست با موفقیت ویرایش شد.' : 'فهرست جدید با موفقیت ساخته شد.');
      onSaved(saved);
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: string }).message)
          : '';
      if (message.includes('duplicate key') || message.includes('curated_lists_slug_key')) {
        setError('این نشانی (slug) قبلاً برای فهرست دیگری استفاده شده است.');
      } else {
        setError(message || 'ذخیرهٔ فهرست با خطا مواجه شد. مطمئن شوید مایگریشن فهرست‌ها اجرا شده باشد.');
      }
    } finally {
      setSaving(false);
    }
  };

  const filterSummary = summarizeListFilterParams(filterParams);

  return (
    <Modal
      onClose={onClose}
      title={isEditing ? 'ویرایش فهرست' : 'ساخت فهرست جدید'}
      subtitle="فهرست پویا بر پایهٔ فیلترهای کاتالوگ یا فهرست ویراستاری‌شده با انتخاب دستی آثار"
      maxWidth="max-w-2xl"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border border-border bg-surface dark:bg-elevated text-ink-muted hover:text-ink text-sm font-medium transition-colors cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="submit"
            form="curated-list-editor-form"
            disabled={saving}
            className="min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'در حال ذخیره…' : isEditing ? 'ذخیرهٔ تغییرات' : 'ساخت فهرست'}
          </button>
        </div>
      }
    >
      <form id="curated-list-editor-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-danger-soft text-danger text-xs font-medium border border-danger/20 dark:border-danger/45"
          >
            {error}
          </div>
        )}

        {/* List type selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setListType('editorial')}
            className={`p-3 rounded-xl border text-start transition-colors cursor-pointer ${
              listType === 'editorial'
                ? 'border-accent dark:border-accent/70 bg-accent-soft/60 dark:bg-accent-soft/75 text-ink'
                : 'border-border bg-surface dark:bg-canvas/55 text-ink-muted hover:border-border-strong'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-ink">
              <ListChecks className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
              <span>فهرست ویراستاری‌شده (دستی)</span>
            </div>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
              انتخاب دستی آثار همراه با ترتیب دلخواه و یادداشت ویراستار برای هر نمایشنامه
            </p>
          </button>

          <button
            type="button"
            onClick={() => setListType('dynamic')}
            className={`p-3 rounded-xl border text-start transition-colors cursor-pointer ${
              listType === 'dynamic'
                ? 'border-accent dark:border-accent/70 bg-accent-soft/60 dark:bg-accent-soft/75 text-ink'
                : 'border-border bg-surface dark:bg-canvas/55 text-ink-muted hover:border-border-strong'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-ink">
              <SlidersHorizontal className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
              <span>فهرست پویا (بر پایهٔ فیلتر)</span>
            </div>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
              به‌روزرسانی خودکار با ثبت آثار تازه بر اساس فیلترهای سال، زبان، بازیگران و…
            </p>
          </button>
        </div>

        {/* Core metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink">عنوان فهرست *</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: نمایشنامه‌های ایرانی دههٔ ۱۳۵۰"
              className={INPUT_CLASS}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink">نشانی انگلیسی (Slug) *</span>
            <input
              type="text"
              required
              dir="ltr"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="iranian-plays-1350s"
              className={`${INPUT_CLASS} text-left font-mono text-xs`}
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-ink">زیرعنوان کوتاه</span>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="توضیح یک‌خطی برای نمایش روی کارت فهرست"
            className={INPUT_CLASS}
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-ink">توضیح و مقدمهٔ پژوهشی / ویراستاری</span>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="معرفی معیارهای انتخاب آثار یا زمینهٔ تاریخی این فهرست…"
            className={`${INPUT_CLASS} min-h-[84px]`}
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink">دسته‌بندی</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CuratedListCategory)}
              className={INPUT_CLASS}
            >
              {CURATED_LIST_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink">ترتیب نمایش</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
              className={`${INPUT_CLASS} text-left`}
            />
          </label>

          <div className="flex flex-col justify-end gap-2 pb-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="rounded border-border-strong text-accent focus:ring-accent"
              />
              <span>منتشرشده (قابل مشاهده برای همه)</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="rounded border-border-strong text-accent focus:ring-accent"
              />
              <span>برجسته در ابتدای فهرست‌ها</span>
            </label>
          </div>
        </div>

        {/* Dynamic filter builder */}
        {listType === 'dynamic' && (
          <div className="p-4 rounded-2xl border border-border bg-subtle/40 dark:bg-canvas/55 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>تنظیم فیلترهای فهرست پویا</span>
              </div>
              {Object.keys(filterParams).length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterParams({})}
                  className="min-h-[44px] sm:min-h-[32px] px-2 text-xs text-ink-muted hover:text-danger transition-colors cursor-pointer"
                >
                  پاک کردن فیلترها
                </button>
              )}
            </div>

            {/* Paste catalog URL shortcut */}
            <div className="space-y-1">
              <label htmlFor="curated-list-catalog-url" className="text-xs font-medium text-ink-muted block">
                استخراج سریع از نشانی صفحهٔ «آثار» (اختیاری)
              </label>
              <div className="flex gap-2">
                <input
                  id="curated-list-catalog-url"
                  type="text"
                  dir="ltr"
                  value={catalogUrlInput}
                  onChange={(e) => setCatalogUrlInput(e.target.value)}
                  placeholder="/works?src=fa&wymin=1350&wymax=1359&wycal=solar"
                  className={`${INPUT_CLASS} text-left text-xs font-mono flex-1`}
                />
                <button
                  type="button"
                  onClick={handleImportFromUrl}
                  className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3 rounded-xl border border-border bg-surface dark:bg-elevated hover:border-border-strong text-xs font-semibold text-ink shrink-0 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>اعمال</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-muted">نوع اثر</span>
                <select
                  value={filterParams.src || 'all'}
                  onChange={(e) =>
                    updateFilter('src', e.target.value as 'all' | 'fa' | 'translated')
                  }
                  className={INPUT_CLASS}
                >
                  <option value="all">همه</option>
                  <option value="fa">فارسی (تألیفی)</option>
                  <option value="translated">ترجمه‌شده</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-muted">زبان مبدأ</span>
                <select
                  value={filterParams.lang || 'all'}
                  onChange={(e) => updateFilter('lang', e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="all">همهٔ زبان‌ها</option>
                  {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-muted">مرتب‌سازی پیش‌فرض</span>
                <select
                  value={filterParams.sort || 'newest'}
                  onChange={(e) => updateFilter('sort', e.target.value as SortOption)}
                  className={INPUT_CLASS}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-muted">سال نگارش از</span>
                <input
                  type="text"
                  dir="ltr"
                  value={filterParams.wymin || ''}
                  onChange={(e) => updateFilter('wymin', parseFlexibleDigits(e.target.value))}
                  placeholder="1350"
                  className={`${INPUT_CLASS} text-left`}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-muted">سال نگارش تا</span>
                <input
                  type="text"
                  dir="ltr"
                  value={filterParams.wymax || ''}
                  onChange={(e) => updateFilter('wymax', parseFlexibleDigits(e.target.value))}
                  placeholder="1359"
                  className={`${INPUT_CLASS} text-left`}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-muted">تقویم نگارش</span>
                <select
                  value={filterParams.wycal || 'gregorian'}
                  onChange={(e) =>
                    updateFilter('wycal', e.target.value as 'solar' | 'gregorian')
                  }
                  className={INPUT_CLASS}
                >
                  <option value="gregorian">میلادی</option>
                  <option value="solar">شمسی</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-muted">وضعیت انتشار</span>
                <select
                  value={filterParams.status || 'all'}
                  onChange={(e) => updateFilter('status', e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="all">همه</option>
                  {PUBLICATION_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-muted">بازیگر از</span>
                <input
                  type="text"
                  dir="ltr"
                  value={filterParams.cmin || ''}
                  onChange={(e) => updateFilter('cmin', parseFlexibleDigits(e.target.value))}
                  placeholder="2"
                  className={`${INPUT_CLASS} text-left`}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-muted">بازیگر تا</span>
                <input
                  type="text"
                  dir="ltr"
                  value={filterParams.cmax || ''}
                  onChange={(e) => updateFilter('cmax', parseFlexibleDigits(e.target.value))}
                  placeholder="4"
                  className={`${INPUT_CLASS} text-left`}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-muted">حداکثر مدت (دقیقه)</span>
                <input
                  type="text"
                  dir="ltr"
                  value={filterParams.dmax || ''}
                  onChange={(e) => updateFilter('dmax', parseFlexibleDigits(e.target.value))}
                  placeholder="60"
                  className={`${INPUT_CLASS} text-left`}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-muted">برچسب‌ها (با |)</span>
                <input
                  type="text"
                  value={filterParams.tags || ''}
                  onChange={(e) => updateFilter('tags', e.target.value)}
                  placeholder="تراژدی|معاصر"
                  className={INPUT_CLASS}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
              <label className="inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterParams.mono === '1'}
                  onChange={(e) => updateFilter('mono', e.target.checked ? '1' : '')}
                  className="rounded border-border-strong text-accent"
                />
                <span>فقط تک‌نفره (مونولوگ)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterParams.multi === '1'}
                  onChange={(e) => updateFilter('multi', e.target.checked ? '1' : '')}
                  className="rounded border-border-strong text-accent"
                />
                <span>دارای چند نسخه/ترجمه</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterParams.relay === '1'}
                  onChange={(e) => updateFilter('relay', e.target.checked ? '1' : '')}
                  className="rounded border-border-strong text-accent"
                />
                <span>ترجمهٔ باواسطه</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterParams.view === 'productions'}
                  onChange={(e) => updateFilter('view', e.target.checked ? 'productions' : '')}
                  className="rounded border-border-strong text-accent"
                />
                <span>نمایش کارت اجراهای صحنه‌ای</span>
              </label>
            </div>

            {filterSummary.length > 0 && (
              <p className="pt-2 border-t border-border/70 text-xs text-ink-muted leading-relaxed tabular-nums">
                <span className="font-semibold text-ink">خلاصهٔ فیلترها: </span>
                {filterSummary.join(' · ')}
              </p>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
