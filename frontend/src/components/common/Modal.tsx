import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface ModalProps {
    title: string;
    children: ReactNode;
    onClose: () => void;
    maxWidth?: string;
}

export function Modal({ title, children, onClose, maxWidth = 'max-w-md' }: ModalProps) {
    // Close on Escape key
    useEffect(() => {
        const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [onClose]);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div className={`relative w-full ${maxWidth} bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150`}>
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-zinc-800">
                    <h2 className="text-base font-semibold text-white">{title}</h2>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
                {/* Body */}
                <div className="p-5">{children}</div>
            </div>
        </div>
    );
}

interface ConfirmModalProps {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
    /** Optional extra button (e.g. "Save & Delete") */
    extraAction?: { label: string; onClick: () => void };
}

export function ConfirmModal({
    title,
    message,
    confirmLabel,
    cancelLabel,
    danger = false,
    onConfirm,
    onCancel,
    extraAction,
}: ConfirmModalProps) {
    const { t } = useTranslation();
    const finalConfirmLabel = confirmLabel || t('common.confirm');
    const finalCancelLabel = cancelLabel || t('common.cancel');

    return (
        <Modal title={title} onClose={onCancel}>
            <p className="text-zinc-300 text-sm leading-relaxed mb-6 whitespace-pre-line">{message}</p>
            <div className="flex gap-2 justify-end">
                <button
                    onClick={onCancel}
                    className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                >
                    {finalCancelLabel}
                </button>
                {extraAction && (
                    <button
                        onClick={extraAction.onClick}
                        className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                    >
                        {extraAction.label}
                    </button>
                )}
                <button
                    onClick={onConfirm}
                    className={`px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors ${danger ? 'bg-red-600 hover:bg-red-500' : 'bg-zinc-700 hover:bg-zinc-600'
                        }`}
                >
                    {finalConfirmLabel}
                </button>
            </div>
        </Modal>
    );
}
