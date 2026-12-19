import React from 'react';
import { useStore } from '../context/StoreContext';

export function PolicyPage({
  policyKey,
}: {
  policyKey: 'privacy' | 'terms' | 'warranty' | 'returns';
}) {
  const { settings } = useStore();
  const doc = settings.policies[policyKey];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-[#E4E4E7] p-6 sm:p-10">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A] mb-3">
          <span>{settings.businessName}</span>
          <span aria-hidden="true">·</span>
          <span>Last updated {doc.lastUpdated}</span>
          {doc.isDraft && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#D97706] font-semibold">
                Draft Policy (Pending Owner Approval)
              </span>
            </>
          )}
        </div>
        <h1 className="font-display text-3xl font-extrabold text-[#18181B] mb-6">{doc.title}</h1>
        <div className="space-y-4 text-sm text-[#27272A] leading-relaxed whitespace-pre-line">
          {doc.content}
        </div>
      </div>
    </div>
  );
}
