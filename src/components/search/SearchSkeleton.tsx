import React from 'react';

export interface SearchSkeletonProps {
  count?: number;
}

export default function SearchSkeleton({ count = 5 }: SearchSkeletonProps) {
  return (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="surface-card rounded-xl p-5 animate-pulse">
          <div className="flex justify-between items-start gap-4 mb-3">
            <div className="h-5 bg-subtle rounded w-2/3" />
            <div className="h-5 bg-subtle rounded-full w-20" />
          </div>
          <div className="h-4 bg-subtle rounded w-1/2 mb-2" />
          <div className="h-4 bg-subtle rounded w-1/3 mb-4" />
          <div className="flex gap-2">
            <div className="h-6 bg-subtle rounded-md w-20" />
            <div className="h-6 bg-subtle rounded-md w-16" />
            <div className="h-6 bg-subtle rounded-md w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}
