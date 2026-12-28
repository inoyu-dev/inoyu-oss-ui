import React from 'react';

type AuthBrandHeaderProps = {
  title: string;
  subtitle?: string;
};

export function AuthBrandHeader({ title, subtitle }: AuthBrandHeaderProps) {
  return (
    <div className="text-center">
      <img
        src="/inoyu-logo.svg"
        alt="Inoyu"
        className="mx-auto h-12 w-auto"
      />
      <p className="mt-3 text-sm font-medium tracking-wide text-indigo-600 dark:text-indigo-400">
        Customer Data Platform
      </p>
      <h1 className="mt-4 text-3xl font-extrabold text-gray-900 dark:text-white">
        {title}
      </h1>
      {subtitle ? (
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{subtitle}</p>
      ) : null}
    </div>
  );
}
