import { useTranslation } from 'react-i18next';
import { BookOpen, AlertCircle, ChevronDown, ChevronRight } from 'lucide-react';
import type { ConfigResponse, ProviderMeta } from '../../services/api';
import { PlatformIcon } from '../../components/common/PlatformIcon';
import { ConfigFieldRenderer } from './ConfigFieldRenderer';

interface PlatformConfigCardProps {
    platformId: string;
    providerMeta?: ProviderMeta;
    configs: ConfigResponse[];
    isExpanded: boolean;
    onToggle: (id: string) => void;
    formValues: Record<string, string>;
    updateField: (category: string, key: string, value: string) => void;
    onShowGuide: (title: string, content: string) => void;
    isFetching?: boolean;
}

export function PlatformConfigCard({
    platformId,
    providerMeta,
    configs,
    isExpanded,
    onToggle,
    formValues,
    updateField,
    onShowGuide,
    isFetching
}: PlatformConfigCardProps) {
    const { t, i18n } = useTranslation();
    const currentLang = i18n.language.split('-')[0] || 'en';
    const hasInvalid = configs.some((c) => c.config_status === 'invalid' || c.config_status === 'expired');

    return (
        <div className={`bg-zinc-900/40 border transition-all duration-200 rounded-2xl overflow-hidden border-zinc-800 ${isExpanded ? 'shadow-lg bg-zinc-900/80' : 'hover:border-zinc-700'}`}>
            {/* Accordion Header */}
            <button
                onClick={() => onToggle(platformId)}
                className="w-full px-5 py-4 flex items-center justify-between select-none"
            >
                <div className="flex items-center gap-3">
                    <PlatformIcon platform={platformId} className="w-8 h-8 rounded-lg" />
                    <div className="flex flex-col items-start">
                        <span className="text-base font-bold text-white">
                            {providerMeta?.name?.[currentLang] || providerMeta?.name?.['en'] || platformId}
                        </span>
                        {configs.length === 0 ? (
                            <span className="text-[10px] text-zinc-500 uppercase tracking-widest">{t('settings.no_config_required', 'No Configuration Required')}</span>
                        ) : (
                            <span className="text-[10px] text-zinc-500 uppercase tracking-widest">{configs.length} {t('settings.fields', 'Fields')}</span>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    {providerMeta?.guide_markdown && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onShowGuide(
                                    `${providerMeta.name[currentLang] || providerMeta.name['en']} ${t('settings.guide', 'Guide')}`,
                                    providerMeta.guide_markdown![currentLang] || providerMeta.guide_markdown!['en']
                                );
                            }}
                            className="flex items-center gap-1.5 shrink-0 px-2 py-1 rounded-lg text-[10px] font-bold text-chzzk bg-chzzk/10 border border-chzzk/20 hover:bg-chzzk/20 transition-colors"
                            title={t('settings.view_guide', 'View Guide')}
                        >
                            <BookOpen className="w-3 h-3" />
                            {t('settings.guide', 'Guide')}
                        </button>
                    )}

                    {/* Show summary badges if collapsed or if invalid */}
                    {hasInvalid && (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-red-500 bg-red-500/10 px-2 py-1 rounded-md border border-red-500/20">
                            <AlertCircle className="w-3 h-3" />
                            {t('settings.status_invalid')}
                        </span>
                    )}

                    <div className={`p-1.5 rounded-lg transition-colors ${isExpanded ? 'bg-zinc-800 text-white' : 'text-zinc-500'}`}>
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </div>
                </div>
            </button>

            {/* Accordion Body */}
            {isExpanded && (
                <div className="px-5 pb-5 pt-2 border-t border-zinc-800/50 bg-zinc-950/20">
                    {configs.length === 0 ? (
                        <div className="text-sm text-zinc-500 py-4 flex items-center justify-center italic">
                            {t('settings.no_config_fields', '이 플랫폼은 추가 설정이 필요하지 않습니다.')}
                        </div>
                    ) : (
                        <div className="space-y-4 mt-2">
                            {configs.map((cfg) => (
                                <ConfigFieldRenderer
                                    key={cfg.config_key}
                                    category={platformId}
                                    config={cfg}
                                    value={formValues[cfg.config_key] ?? ''}
                                    onChange={updateField}
                                    providerMeta={providerMeta}
                                    isFetching={isFetching}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
