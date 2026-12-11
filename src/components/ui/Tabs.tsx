'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

type TabsContextType = {
    value?: string;
    onValueChange?: (value: string) => void;
};

const TabsContext = React.createContext<TabsContextType>({});

interface TabsProps {
    defaultValue?: string;
    value?: string;
    onValueChange?: (value: string) => void;
    children: React.ReactNode;
    className?: string;
}

export function Tabs({
    defaultValue,
    value: controlledValue,
    onValueChange,
    children,
    className,
}: TabsProps) {
    const [value, setValue] = React.useState(controlledValue || defaultValue);

    React.useEffect(() => {
        if (controlledValue !== undefined) {
            setValue(controlledValue);
        }
    }, [controlledValue]);

    const handleValueChange = React.useCallback(
        (newValue: string) => {
            setValue(newValue);
            onValueChange?.(newValue);
        },
        [onValueChange]
    );

    return (
        <TabsContext.Provider value={{ value, onValueChange: handleValueChange }}>
            <div className={cn('w-full', className)}>{children}</div>
        </TabsContext.Provider>
    );
}

interface TabsListProps {
    children: React.ReactNode;
    className?: string;
}

export function TabsList({ children, className }: TabsListProps) {
    return (
        <div
            className={cn(
                // Same look as Segmented: soft track, white pill under the active tab.
                'inline-flex items-center rounded-xl bg-black/[0.04] p-1 dark:bg-white/[0.06]',
                className
            )}
        >
            {children}
        </div>
    );
}

interface TabsTriggerProps {
    value: string;
    children: React.ReactNode;
    className?: string;
    disabled?: boolean;
}

export function TabsTrigger({
    value,
    children,
    className,
    disabled,
}: TabsTriggerProps) {
    const { value: contextValue, onValueChange } = React.useContext(TabsContext);
    const isActive = contextValue === value;

    return (
        <button
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={disabled}
            onClick={() => onValueChange?.(value)}
            className={cn(
                'relative z-0 inline-flex h-8 items-center justify-center whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--agora-blue)]/50 disabled:pointer-events-none disabled:opacity-50',
                isActive
                    ? 'text-light-text-primary dark:text-white'
                    : 'text-light-text-muted hover:text-light-text-primary dark:text-neutral-400 dark:hover:text-white',
                className
            )}
        >
            {isActive && (
                <motion.div
                    layoutId="active-tab"
                    className="absolute inset-0 z-[-1] rounded-lg border border-black/[0.06] bg-white dark:border-white/10 dark:bg-white/[0.12]"
                    transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
            )}
            <span className="relative z-10">{children}</span>
        </button>
    );
}

interface TabsContentProps {
    value: string;
    children: React.ReactNode;
    className?: string;
}

export function TabsContent({ value, children, className }: TabsContentProps) {
    const { value: contextValue } = React.useContext(TabsContext);
    const isActive = contextValue === value;

    return (
        <AnimatePresence mode="wait">
            {isActive && (
                <motion.div
                    key={value}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    role="tabpanel"
                    className={cn('focus-visible:outline-none mt-4', className)}
                >
                    {children}
                </motion.div>
            )}
        </AnimatePresence>
    );
}
