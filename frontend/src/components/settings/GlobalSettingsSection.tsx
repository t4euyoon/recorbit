import { useTranslation } from 'react-i18next';
import { FolderOpen, Clock, Layers, Activity } from 'lucide-react';
import type { ConfigResponse } from '../../services/api';
import { ConfigFieldRenderer } from './ConfigFieldRenderer';

// Global 키에 대한 아이콘/메타
const globalKeyMeta: Record<string, { icon: any; type: 'text' | 'number' | 'radio'; options?: { value: string, label: string, activeClass?: string }[]; min?: number; max?: number; step?: number; desc?: string }> = {
    record_save_path: { icon: FolderOpen, type: 'text', desc: 'settings.record_save_path_desc' },
    check_interval_seconds: { icon: Clock, type: 'number', min: 10, step: 10, desc: 'settings.check_interval_seconds_desc' },
    max_concurrent_records: { icon: Layers, type: 'number', min: 1, max: 10, step: 1, desc: 'settings.max_concurrent_records_desc' },
    log_level: {
        icon: Activity, type: 'radio', options: [
            { value: 'silent', label: 'settings.log_level_silent', activeClass: 'bg-zinc-700 text-zinc-200 shadow-md ring-1 ring-zinc-500/50' },
            { value: 'info', label: 'settings.log_level_info', activeClass: 'bg-emerald-600/80 text-white shadow-md ring-1 ring-emerald-500/50' },
            { value: 'warn', label: 'settings.log_level_warn', activeClass: 'bg-amber-600/80 text-white shadow-md ring-1 ring-amber-500/50' },
            { value: 'error', label: 'settings.log_level_error', activeClass: 'bg-red-600/80 text-white shadow-md ring-1 ring-red-500/50' }
        ], desc: 'settings.log_level_desc'
    },
};

interface GlobalSettingsSectionProps {
    configs: ConfigResponse[];
    formValues: Record<string, string>;
    updateField: (category: string, key: string, value: string) => void;
}

export function GlobalSettingsSection({ configs, formValues, updateField }: GlobalSettingsSectionProps) {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col gap-4 mt-2">
            <div className="flex items-center justify-between gap-4 border-b border-zinc-800/50 pb-4">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <FolderOpen className="w-5 h-5 text-chzzk" />
                    {t('settings.tab_global')}
                </h2>
            </div>

            <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-chzzk to-emerald-500 opacity-50"></div>
                <div className="space-y-4">
                    {Object.keys(globalKeyMeta).map(key => {
                        const cfg = configs.find(c => c.config_key === key);
                        if (!cfg) return null;
                        return (
                            <ConfigFieldRenderer
                                key={cfg.config_key}
                                category="global"
                                config={cfg}
                                value={formValues[cfg.config_key] ?? ''}
                                onChange={updateField}
                                isGlobal={true}
                                globalMeta={globalKeyMeta[cfg.config_key]}
                            />
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
