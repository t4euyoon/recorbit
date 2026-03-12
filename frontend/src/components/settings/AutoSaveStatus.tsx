import { Loader2, CircleCheck as CheckCircle, CircleAlert as AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

interface AutoSaveStatusProps {
    saveState: SaveState;
}

export function AutoSaveStatus({ saveState }: AutoSaveStatusProps) {
    const { t } = useTranslation();

    return (
        <div className={`fixed top-6 right-6 z-50 transition-all duration-300 ${saveState === 'idle' ? 'opacity-0 translate-y-[-10px] pointer-events-none' : 'opacity-100 translate-y-0'}`}>
            <div className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold shadow-lg backdrop-blur-md ${saveState === 'saving' ? 'bg-zinc-800/90 text-zinc-300 border border-zinc-700/50' :
                saveState === 'error' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                    'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                }`}>
                {saveState === 'saving' ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> {t('common.saving', '저장 중...')}</>
                ) : saveState === 'error' ? (
                    <><AlertCircle className="w-4 h-4" /> {t('common.error')}</>
                ) : (
                    <><CheckCircle className="w-4 h-4" /> {t('common.saved')}</>
                )}
            </div>
        </div>
    );
}
