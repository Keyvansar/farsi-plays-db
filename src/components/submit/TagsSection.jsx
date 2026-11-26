import React, { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { normalizeFarsi } from '../../utils/textUtils';

export default function TagsSection({ lockedFields = {} }) {
  const { control, setValue } = useFormContext();
  const [inputValue, setInputValue] = useState('');

  const watchedTags = useWatch({ control, name: 'tags' });
  const tags = Array.isArray(watchedTags)
    ? watchedTags.filter((t) => typeof t === 'string' && t.length > 0)
    : [];

  const isLocked = !!lockedFields.tags;

  const handleAdd = () => {
    const normalized = normalizeFarsi(inputValue);
    if (normalized && !tags.includes(normalized)) {
      setValue('tags', [...tags, normalized], { shouldDirty: true, shouldValidate: true });
      setInputValue('');
    }
  };

  const handleRemove = (tagToRemove) => {
    setValue(
      'tags',
      tags.filter((t) => t !== tagToRemove),
      { shouldDirty: true, shouldValidate: true }
    );
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <div>
      <label className="block text-sm font-semibold text-gray-800 mb-1.5">
        برچسب‌ها
        {isLocked && <span className="text-xs text-gray-400 mr-2">(موجود)</span>}
      </label>

      {/* Existing Tags */}
      <div className="flex flex-wrap gap-2 mb-3">
        {tags.map((tag) => (
          <span
            key={tag}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium ${
              isLocked ? 'bg-gray-200 text-gray-600' : 'bg-indigo-100 text-indigo-800'
            }`}
          >
            {tag}
            {!isLocked && (
              <button
                type="button"
                onClick={() => handleRemove(tag)}
                className="text-indigo-400 hover:text-indigo-600 font-bold"
                aria-label={`حذف برچسب ${tag}`}
              >
                ✕
              </button>
            )}
          </span>
        ))}
      </div>

      {/* Add New Tag Input */}
      {!isLocked && (
        <div className="flex gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="برچسب جدید تایپ کنید و Enter بزنید..."
            className="flex-1 px-3 py-2 border-2 border-gray-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-0"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            افزودن
          </button>
        </div>
      )}
    </div>
  );
}
