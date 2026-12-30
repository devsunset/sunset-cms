import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../../lib/utils';

import { Slot } from '@radix-ui/react-slot';

const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-transparent text-[13px] font-semibold tracking-[-0.01em] shadow-[0_1px_2px_rgb(15_23_42/0.14),inset_0_1px_0_rgb(255_255_255/0.16)] transition-all duration-150 hover:-translate-y-px hover:shadow-[0_3px_8px_rgb(15_23_42/0.16),inset_0_1px_0_rgb(255_255_255/0.18)] active:translate-y-0 active:shadow-[inset_0_2px_4px_rgb(15_23_42/0.18)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'border-primary/70 bg-primary text-primary-foreground hover:bg-primary/90',
        destructive:
          'border-destructive/70 bg-destructive text-white hover:bg-destructive/90',
        outline:
          'border-input bg-card text-foreground shadow-[0_1px_2px_rgb(15_23_42/0.10),inset_0_1px_0_rgb(255_255_255/0.65)] hover:border-foreground/35 hover:bg-accent hover:text-accent-foreground',
        secondary:
          'border-border bg-secondary text-secondary-foreground hover:border-foreground/25 hover:bg-secondary/80',
        ghost:
          'text-muted-foreground shadow-none hover:bg-accent hover:text-accent-foreground hover:shadow-none active:shadow-none',
        link: 'text-primary shadow-none underline-offset-4 hover:translate-y-0 hover:shadow-none hover:underline active:shadow-none',
      },
      size: {
        default: 'h-8 px-3.5',
        sm: 'h-7 min-w-14 rounded-md px-3 text-xs',
        lg: 'h-9 rounded-md px-5 text-sm',
        icon: 'h-8 w-8',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
