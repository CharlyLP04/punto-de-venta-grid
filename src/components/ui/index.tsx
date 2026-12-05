import type { ButtonHTMLAttributes, HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

type ButtonVariant = 'primary' | 'light' | 'ghost' | 'danger';

export function Button({
  variant = 'light',
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const styles: Record<ButtonVariant, string> = {
    primary: 'bg-[var(--action)] text-[var(--action-ink)] border border-transparent shadow-sm hover:brightness-105',
    light: 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)]',
    ghost: 'bg-transparent text-[var(--text-secondary)] border border-transparent hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]',
    danger: 'bg-[color-mix(in_srgb,var(--store-danger)_14%,var(--bg-surface))] text-[var(--store-danger)] border border-[color-mix(in_srgb,var(--store-danger)_35%,transparent)] hover:border-[var(--store-danger)]',
  };
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]',
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn(
        'rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)]',
        className,
      )}
      {...props}
    />
  );
}

export function Badge({
  tone = 'neutral',
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'accent' }) {
  const styles = {
    neutral: 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
    success: 'bg-[var(--stock-bg)] text-[var(--stock-ink)] border-[color-mix(in_srgb,var(--store-green)_30%,transparent)]',
    warning: 'bg-[color-mix(in_srgb,var(--store-warning)_16%,var(--bg-surface))] text-[var(--store-warning)] border-[color-mix(in_srgb,var(--store-warning)_32%,transparent)]',
    danger: 'bg-[color-mix(in_srgb,var(--store-danger)_16%,var(--bg-surface))] text-[var(--store-danger)] border-[color-mix(in_srgb,var(--store-danger)_35%,transparent)]',
    accent: 'bg-[var(--action-soft)] text-[var(--action)] border-[color-mix(in_srgb,var(--action)_35%,transparent)]',
  };
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums', styles[tone], className)}
      {...props}
    />
  );
}

export function ProgressBar({
  value,
  max = 100,
  tone = 'success',
  label,
  className,
}: {
  value: number;
  max?: number;
  tone?: 'success' | 'warning' | 'danger';
  label: string;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const fill = tone === 'danger' ? 'bg-[var(--store-danger)]' : tone === 'warning' ? 'bg-[var(--store-warning)]' : 'bg-[var(--store-green)]';
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--text-secondary)_26%,transparent)]', className)}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-200', fill)} style={{ width: `${pct}%` }} />
    </div>
  );
}
