import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { Link, type LinkProps } from "react-router";
import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import { AlertTriangle, ChevronDown, Info, RotateCw } from "lucide-react";
import { useI18n } from "../i18n/useI18n";
import { useReducedMotion } from "../lib/settings";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------ */
/* Buttons                                                            */
/* ------------------------------------------------------------------ */
type Variant = "primary" | "secondary" | "ghost";
const btnBase =
  "group relative inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[background,color,box-shadow,transform] duration-300 ease-[var(--ease-out)] active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none select-none whitespace-nowrap";
const btnVariant: Record<Variant, string> = {
  primary:
    "bg-fire text-white shadow-[0_0_0_1px_rgba(255,255,255,0.08)_inset,0_10px_30px_-10px_var(--glow)] hover:bg-fire-2 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.12)_inset,0_14px_40px_-10px_var(--glow)]",
  secondary: "bg-surface-2 text-fg border border-line-2 hover:bg-surface-3",
  ghost: "text-fg-2 hover:text-fg hover:bg-surface-2",
};
const btnSize = { sm: "h-8 px-3 text-[13px]", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-[15px]" };

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof btnSize }) {
  return <button type="button" className={cx(btnBase, btnVariant[variant], btnSize[size], className)} {...p} />;
}

export function LinkButton({
  variant = "secondary",
  size = "md",
  className,
  ...p
}: LinkProps & { variant?: Variant; size?: keyof typeof btnSize }) {
  return <Link className={cx(btnBase, btnVariant[variant], btnSize[size], className)} {...p} />;
}

export function IconButton({
  label,
  className,
  active,
  children,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex h-9 w-9 items-center justify-center rounded-full text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg",
        active && "bg-surface-2 text-fg",
        className,
      )}
      {...p}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented control                                                  */
/* ------------------------------------------------------------------ */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
  className,
}: {
  options: { value: T; label: ReactNode; title?: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx("relative inline-flex rounded-full border border-line bg-surface-2/70 p-0.5", className)}
      onKeyDown={(e) => {
        const i = options.findIndex((o) => o.value === value);
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          onChange(options[(i + 1) % options.length].value);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          onChange(options[(i - 1 + options.length) % options.length].value);
        }
      }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cx(
              "relative z-10 rounded-full font-medium transition-colors",
              size === "sm" ? "h-7 px-2.5 text-[12px]" : "h-8 px-3.5 text-[13px]",
              active ? "text-fg" : "text-muted hover:text-fg-2",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 -z-10 rounded-full bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.2),0_0_0_1px_var(--line-2)]"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tooltip / info tip (hover + focus + tap)                           */
/* ------------------------------------------------------------------ */
export function InfoTip({ text, label, className }: { text: ReactNode; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <span ref={ref} className={cx("relative inline-flex", className)} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-label={label ?? (typeof text === "string" ? text : "Info")}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-faint transition-colors hover:text-fg"
      >
        <Info size={14} />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 rounded-xl border border-line-2 bg-surface-3 p-3 text-left text-[12.5px] leading-snug font-normal normal-case tracking-normal text-fg-2 shadow-xl"
        >
          {text}
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Disclosure                                                         */
/* ------------------------------------------------------------------ */
export function Disclosure({
  title,
  children,
  defaultOpen = false,
  className,
}: {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={cx("border-t border-line", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-4 py-3 text-left text-[13px] font-medium text-fg-2 hover:text-fg"
      >
        {title}
        <ChevronDown size={16} className={cx("shrink-0 transition-transform duration-300", open && "rotate-180")} />
      </button>
      <motion.div
        id={id}
        initial={false}
        animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="overflow-hidden"
        hidden={!open}
      >
        <div className="pb-4 text-[13.5px] leading-relaxed text-muted">{children}</div>
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Animated number                                                    */
/* ------------------------------------------------------------------ */
export function AnimatedNumber({ value, format, className }: { value: number; format: (v: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduced = useReducedMotion();
  const mv = useMotionValue(reduced ? value : 0);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { duration: 1.6, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [inView, value, reduced, mv]);
  // Screen readers get the final value immediately.
  return (
    <span ref={ref} className={className}>
      <span aria-hidden="true">
        <motion.span>{text}</motion.span>
      </span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Scroll reveal                                                      */
/* ------------------------------------------------------------------ */
export function Reveal({ children, delay = 0, className, y = 24 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Section header                                                     */
/* ------------------------------------------------------------------ */
export function SectionHeader({
  eyebrow,
  title,
  lead,
  action,
  id,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  action?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <Reveal className={cx("mb-8 flex flex-col gap-4 md:mb-10 md:flex-row md:items-end md:justify-between", className)}>
      <div className="max-w-2xl">
        {eyebrow && <div className="eyebrow mb-3">{eyebrow}</div>}
        <h2 id={id} className="text-[clamp(1.6rem,3.2vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-fg">
          {title}
        </h2>
        {lead && <p className="mt-3 text-[15px] leading-relaxed text-muted md:text-base">{lead}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </Reveal>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "fire" | "ok" | "bad" | "info"; className?: string }) {
  const tones = {
    neutral: "bg-surface-2 text-fg-2 border-line",
    fire: "bg-fire-soft text-fire-ink border-[color:var(--fire-soft)]",
    ok: "bg-[color-mix(in_oklab,var(--ok)_14%,transparent)] text-ok border-transparent",
    bad: "bg-[color-mix(in_oklab,var(--bad)_14%,transparent)] text-bad border-transparent",
    info: "bg-[color-mix(in_oklab,var(--info)_14%,transparent)] text-info border-transparent",
  };
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11.5px] font-medium", tones[tone], className)}>
      {children}
    </span>
  );
}

export function Container({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return <div className={cx("mx-auto w-full px-5 sm:px-8", wide ? "max-w-[1600px]" : "max-w-[1240px]", className)}>{children}</div>;
}

/* ------------------------------------------------------------------ */
/* Loading / error                                                    */
/* ------------------------------------------------------------------ */
export function LoadingBlock({ label, className }: { label?: string; className?: string }) {
  const { d } = useI18n();
  return (
    <div role="status" aria-live="polite" className={cx("flex flex-col items-center justify-center gap-4 py-24 text-muted", className)}>
      <span className="relative flex h-10 w-10 items-center justify-center">
        <span className="pulse-ring absolute inset-0 rounded-full border border-fire" />
        <span className="h-2.5 w-2.5 rounded-full bg-fire" />
      </span>
      <span className="text-sm">{label ?? d.common.loading}</span>
    </div>
  );
}

export function ErrorBlock({ onRetry, error }: { onRetry?: () => void; error?: Error }) {
  const { d } = useI18n();
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
      <AlertTriangle className="text-amber" />
      <h2 className="text-lg font-semibold">{d.common.errorTitle}</h2>
      <p className="text-sm text-muted">{d.common.errorBody}</p>
      {error && <code className="text-[11px] text-faint">{error.message}</code>}
      {onRetry && (
        <Button onClick={onRetry} className="mt-2">
          <RotateCw size={15} /> {d.common.retry}
        </Button>
      )}
    </div>
  );
}

/** Model selector built on a native <select> for full keyboard / mobile accessibility. */
export function NativeSelect({
  value,
  onChange,
  label,
  children,
  className,
  hideLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  children: ReactNode;
  className?: string;
  hideLabel?: boolean;
}) {
  const id = useId();
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={cx("eyebrow", hideLabel && "sr-only")}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-full appearance-none rounded-xl border border-line-2 bg-surface-2 pl-3 pr-9 text-[13.5px] font-medium text-fg outline-none transition-colors hover:bg-surface-3 focus-visible:border-fire"
        >
          {children}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
      </div>
    </div>
  );
}
