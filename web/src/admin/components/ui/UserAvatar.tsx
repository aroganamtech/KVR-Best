import React, { useState, useEffect } from 'react';

export function extractAvatarUrl(record: any): string | null {
  if (!record || typeof record !== 'object') return null;
  const candidates = [
    record.avatarUrl,
    record.profilePhoto,
    record.user?.avatarUrl,
    record.employee?.avatarUrl,
    record.employee?.profilePhoto,
    record.employee?.user?.avatarUrl,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().length > 0) {
      return c.trim();
    }
  }
  return null;
}

interface UserAvatarProps {
  src?: string | null;
  record?: any;
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  record,
  name,
  size = 'sm',
  className = '',
}) => {
  const resolvedSrc = (src && src.trim()) || extractAvatarUrl(record);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc]);

  const initial = (name || record?.fullName || record?.name || 'U')
    .toString()
    .trim()
    .charAt(0)
    .toUpperCase() || 'U';

  const sizeClass = SIZE_CLASSES[size];

  if (resolvedSrc && !imgFailed) {
    return (
      <img
        src={resolvedSrc}
        alt={name || 'Profile'}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 border border-slate-200 bg-slate-100 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 font-bold flex items-center justify-center shrink-0 ${className}`}
      aria-label={name || 'User'}
    >
      {initial}
    </div>
  );
};
