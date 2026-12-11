'use client';

import { Fragment, ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { X } from 'lucide-react';
import { Button } from './Button';
import { cn } from '@/lib/utils';

// Escape closes only the top-most open dialog: each open one joins this stack.
const escapeStack: Array<{ current: () => void }> = [];
let escapeListening = false;
function onEscape(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  const top = escapeStack[escapeStack.length - 1];
  if (!top) return;
  e.preventDefault();
  top.current();
}

/** Close a dialog with Escape. Stacked dialogs close one at a time, top first. */
export function useEscapeToClose(active: boolean, onClose: () => void) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!active) return;
    const entry = { current: () => ref.current() };
    escapeStack.push(entry);
    if (!escapeListening) {
      document.addEventListener('keydown', onEscape);
      escapeListening = true;
    }
    return () => {
      const i = escapeStack.indexOf(entry);
      if (i >= 0) escapeStack.splice(i, 1);
    };
  }, [active]);
}

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl' | 'full';
  showCloseButton?: boolean;
  className?: string;
  contentClassName?: string;
  hideHeader?: boolean;
  elevated?: boolean;
  closeOnBackdrop?: boolean;
}

export function Modal({ 
  isOpen, 
  onClose, 
  title, 
  children,
  footer,
  size = 'md',
  showCloseButton = true,
  className,
  contentClassName,
  hideHeader = false,
  elevated = false,
  closeOnBackdrop = true,
}: ModalProps) {
  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    '2xl': 'max-w-5xl',
    '4xl': 'max-w-7xl',
    full: 'max-w-[96vw]',
  };

  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const isExitingRef = useRef(false);
  useEscapeToClose(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      isExitingRef.current = false;
      gsap.killTweensOf([backdropRef.current, panelRef.current].filter(Boolean));
      const backdrop = backdropRef.current;
      const panel = panelRef.current;
      if (backdrop) gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out' });
      if (panel) gsap.fromTo(panel, { opacity: 0, scale: 0.94, y: 24 }, { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: 'back.out(1.4)', clearProps: 'all' });
    } else if (shouldRender && !isExitingRef.current) {
      isExitingRef.current = true;
      const backdrop = backdropRef.current;
      const panel = panelRef.current;
      const complete = () => {
        setShouldRender(false);
        isExitingRef.current = false;
      };
      gsap.killTweensOf([backdrop, panel].filter(Boolean));
      const tl = gsap.timeline({ onComplete: complete });
      if (panel) tl.to(panel, { opacity: 0, scale: 0.96, y: 12, duration: 0.2, ease: 'power2.in' }, 0);
      if (backdrop) tl.to(backdrop, { opacity: 0, duration: 0.2, ease: 'power2.in' }, 0);
    }
  }, [isOpen, shouldRender]);

  if (!shouldRender) return null;

  return createPortal(
    <Fragment>
      <div
        ref={backdropRef}
        role="presentation"
        onClick={closeOnBackdrop ? onClose : undefined}
        className={cn(
          "fixed inset-0 bg-black/60 dark:bg-black/80 backdrop-blur-sm",
          elevated ? "z-[10070]" : "z-[9999]"
        )}
        style={{ opacity: 0 }}
      />
      <div className={cn(
        "fixed inset-0 flex items-center justify-center p-4 pointer-events-none",
        elevated ? "z-[10071]" : "z-[10000]"
      )}>
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={typeof title === 'string' ? 'agora-modal-title' : undefined}
          className={cn(
            "bg-light-card dark:bg-[var(--dark-card)] rounded-3xl shadow-2xl w-full border border-light-border dark:border-white/15",
            "dark:shadow-[0_24px_64px_rgba(0,0,0,0.65)]",
            sizes[size],
            "max-h-[95vh] overflow-hidden flex flex-col pointer-events-auto",
            className
          )}
          style={{ opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
        >
          {!hideHeader && (
            <div className="flex items-center justify-between p-6 border-b border-light-border dark:border-white/10">
              <h2
                id={typeof title === 'string' ? 'agora-modal-title' : undefined}
                className="text-xl font-heading font-black text-light-text-primary dark:text-dark-text-primary"
              >
                {title}
              </h2>
              {showCloseButton && (
                <button
                  type="button"
                  onClick={onClose}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors p-2 hover:bg-light-surface dark:hover:bg-dark-bg rounded-xl"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>
          )}
          <div className={cn("flex-1 min-h-0 overflow-y-auto p-6 scrollbar-hide", contentClassName)}>
            {children}
          </div>
          {footer && (
            <div className="flex-shrink-0 px-6 py-4 border-t border-light-border dark:border-white/10 bg-light-card dark:bg-[var(--dark-card)]">
              {footer}
            </div>
          )}
        </div>
      </div>
    </Fragment>,
    document.body
  );
}

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: ReactNode;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'primary';
  isLoading?: boolean;
  children?: ReactNode;
  /**
   * Block confirmation while the `children` slot is incomplete — for the cases
   * where confirming needs more than assent, such as naming the access a
   * demoted administrator should keep.
   */
  confirmDisabled?: boolean;
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
  isLoading = false,
  children,
  confirmDisabled = false,
}: ConfirmModalProps) {
  const handleConfirm = async () => {
    // Stay open if the action failed — closing would hide the error and leave
    // the caller to guess whether anything happened.
    try {
      await onConfirm();
    } catch {
      return;
    }
    onClose();
  };

  const confirmButtonVariant = variant === 'danger' ? 'danger' : 'primary';
  const toneClass =
    variant === 'warning'
      ? 'bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/40 text-amber-900 dark:text-amber-100'
      : variant === 'primary'
        ? 'bg-blue-50 dark:bg-sky-500/15 border border-blue-200 dark:border-sky-400/35 text-blue-900 dark:text-sky-100'
        : 'bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-400/40 text-red-900 dark:text-red-100';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm" elevated>
      <div className="space-y-4">
        <div className={`p-4 rounded-lg ${toneClass}`}>
          <p className="text-sm font-medium leading-relaxed whitespace-pre-line">
            {message}
          </p>
        </div>
        {children}
        <div className="flex items-center justify-end gap-3 pt-4">
          <Button variant="ghost" onClick={onClose} disabled={isLoading} className="rounded-xl">
            {cancelText}
          </Button>
          <Button
            variant={confirmButtonVariant}
            onClick={handleConfirm}
            isLoading={isLoading}
            disabled={confirmDisabled || isLoading}
            className="rounded-xl px-6"
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
