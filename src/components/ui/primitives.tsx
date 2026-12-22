import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import * as SelectPrimitive from '@radix-ui/react-select';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { cva, type VariantProps } from 'class-variance-authority';
import { Check, ChevronDown, X } from 'lucide-react';
import { cn } from '../../lib/utils';

/* ========== Button ========== */
const buttonStyles = cva(
  'inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        primary: 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-2xs',
        secondary: 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200/80',
        outline: 'border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 hover:text-zinc-950',
        ghost: 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950',
        destructive: 'bg-red-600 text-white hover:bg-red-700 shadow-2xs',
        destructiveOutline: 'border border-red-200 bg-white text-red-700 hover:bg-red-50',
      },
      size: {
        sm: 'h-7 px-2.5 text-xs',
        md: 'h-8 px-3 text-xs',
        lg: 'h-9 px-4 text-sm',
        icon: 'h-8 w-8 p-0',
      },
    },
    defaultVariants: {
      variant: 'outline',
      size: 'md',
    },
  },
);

export interface ActionButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonStyles> {}

export const Button = React.forwardRef<HTMLButtonElement, ActionButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonStyles({ variant, size }), className)} {...props} />
  ),
);
Button.displayName = 'Button';

/* ========== Input ========== */
export const TextInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'flex h-8 w-full rounded-md border border-zinc-200 bg-white px-2.5 text-xs text-zinc-950 placeholder:text-zinc-400 transition-colors focus-visible:border-zinc-900 focus-visible:outline-none disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
TextInput.displayName = 'TextInput';

/* ========== Status Dot Pill (Zero visual noise) ========== */
export function StatusDot({
  tone,
  label,
}: {
  tone: 'red' | 'amber' | 'green' | 'zinc';
  label: string;
}) {
  const dotColor = {
    red: 'bg-red-500',
    amber: 'bg-amber-500',
    green: 'bg-emerald-600',
    zinc: 'bg-zinc-400',
  }[tone];

  const textColor = {
    red: 'text-red-700',
    amber: 'text-amber-700',
    green: 'text-emerald-700',
    zinc: 'text-zinc-600',
  }[tone];

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap tabular-nums', textColor)}>
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', dotColor)} />
      {label}
    </span>
  );
}

/* ========== Radix Select ========== */
export function SimpleSelect({
  value,
  onValueChange,
  options,
  ariaLabel,
  className,
}: {
  value: string;
  onValueChange: (val: string) => void;
  options: Array<{ value: string; label: string; hint?: string }>;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger
        aria-label={ariaLabel}
        className={cn(
          'inline-flex h-8 items-center justify-between gap-2 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-zinc-900 cursor-pointer',
          className,
        )}
      >
        <SelectPrimitive.Value />
        <SelectPrimitive.Icon>
          <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className="z-50 min-w-[160px] overflow-hidden rounded-lg border border-zinc-200 bg-white p-1 shadow-md"
        >
          <SelectPrimitive.Viewport>
            {options.map((opt) => (
              <SelectPrimitive.Item
                key={opt.value}
                value={opt.value}
                className="relative flex cursor-pointer items-center justify-between gap-3 rounded-md py-1.5 pr-7 pl-2.5 text-xs text-zinc-800 outline-none select-none data-[highlighted]:bg-zinc-100"
              >
                <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                {opt.hint && <span className="text-[11px] text-zinc-400">{opt.hint}</span>}
                <SelectPrimitive.ItemIndicator className="absolute right-2 flex items-center text-zinc-900">
                  <Check className="h-3.5 w-3.5" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

/* ========== Radix Slider ========== */
export function RangeSlider({
  value,
  onValueChange,
  min = 0,
  max = 65,
  step = 5,
  ariaLabel,
}: {
  value: number;
  onValueChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  ariaLabel: string;
}) {
  return (
    <SliderPrimitive.Root
      value={[value]}
      onValueChange={(vals) => onValueChange(vals[0] ?? 0)}
      min={min}
      max={max}
      step={step}
      aria-label={ariaLabel}
      className="relative flex h-5 w-full touch-none items-center select-none cursor-pointer"
    >
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-zinc-200">
        <SliderPrimitive.Range className="absolute h-full bg-zinc-900" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb className="block h-4 w-4 rounded-full border border-zinc-900 bg-white shadow-xs transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-1" />
    </SliderPrimitive.Root>
  );
}

/* ========== Radix Dialog (Centered Modal) ========== */
export function ModalDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  maxWidthClass = 'max-w-md',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="animate-ui-overlay fixed inset-0 z-50 bg-zinc-950/35 backdrop-blur-[1px]" />
        <DialogPrimitive.Content
          className={cn(
            'animate-ui-dialog fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-5 shadow-xl focus:outline-none',
            maxWidthClass,
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogPrimitive.Title className="text-sm font-semibold text-zinc-950">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="mt-0.5 text-xs text-zinc-500">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label="Close dialog"
              className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="mt-4">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/* ========== Radix Right-Side Slide Sheet ========== */
export function SlideSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="animate-ui-overlay fixed inset-0 z-50 bg-zinc-950/30" />
        <DialogPrimitive.Content className="animate-ui-sheet fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-zinc-200 bg-white shadow-xl focus:outline-none">
          <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="truncate text-sm font-semibold text-zinc-950">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="mt-0.5 text-xs text-zinc-500">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label="Close drawer"
              className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/* ========== Radix Dropdown Menu ========== */
export const RowMenu = DropdownMenuPrimitive.Root;
export const RowMenuTrigger = DropdownMenuPrimitive.Trigger;

export function RowMenuContent({
  children,
  align = 'end',
}: {
  children: React.ReactNode;
  align?: 'start' | 'end';
}) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        align={align}
        sideOffset={4}
        className="z-50 min-w-[164px] rounded-lg border border-zinc-200 bg-white p-1 shadow-md"
      >
        {children}
      </DropdownMenuPrimitive.Content>
    </DropdownMenuPrimitive.Portal>
  );
}

export function RowMenuItem({
  children,
  onSelect,
  danger,
}: {
  children: React.ReactNode;
  onSelect: () => void;
  danger?: boolean;
}) {
  return (
    <DropdownMenuPrimitive.Item
      onSelect={onSelect}
      className={cn(
        'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-xs outline-none select-none',
        danger
          ? 'text-red-600 data-[highlighted]:bg-red-50'
          : 'text-zinc-700 data-[highlighted]:bg-zinc-100 data-[highlighted]:text-zinc-950',
      )}
    >
      {children}
    </DropdownMenuPrimitive.Item>
  );
}

export function RowMenuSeparator() {
  return <DropdownMenuPrimitive.Separator className="my-1 h-px bg-zinc-100" />;
}
