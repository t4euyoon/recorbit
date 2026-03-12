import { useTranslation } from 'react-i18next';
import { Layers, Search, Inbox } from 'lucide-react';
import type { ConfigGroup, ProviderMeta } from '../../services/api';
import { PlatformConfigCard } from './PlatformConfigCard';

interface PlatformAccordionListProps {
    platformCategories: string[];
    configs: ConfigGroup;
    providerMap: Record<string, ProviderMeta>;
    searchTerm: string;
    onSearchChange: (val: string) => void;
    expandedPlatforms: Record<string, boolean>;
    onTogglePlatform: (id: string) => void;
    formValues: Record<string, Record<string, string>>;
    updateField: (category: string, key: string, value: string) => void;
    onShowGuide: (title: string, content: string) => void;
    isFetching?: boolean;
}

export function PlatformAccordionList({
    platformCategories,
    configs,
    providerMap,
    searchTerm,
    onSearchChange,
    expandedPlatforms,
    onTogglePlatform,
    formValues,
    updateField,
    onShowGuide,
    isFetching
}: PlatformAccordionListProps) {
    const { t, i18n } = useTranslation();
    const currentLang = i18n.language.split('-')[0] || 'en';

    // Filter platforms based on searchTerm
    const filteredPlatforms = platformCategories.filter(cat => {
        if (!searchTerm) return true;
        const meta = providerMap[cat];
        const name = meta?.name?.[currentLang] || meta?.name?.['en'] || cat;
        const id = meta?.id || cat;
        const term = searchTerm.toLowerCase();
        return name.toLowerCase().includes(term) || id.toLowerCase().includes(term);
    });

    return (
        <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4 border-b border-zinc-800/50 pb-4">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Layers className="w-5 h-5 text-zinc-400" />
                    {t('settings.group_platforms', 'Platform Integrations')}
                </h2>

                <div className="relative w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input
                        type="text"
                        placeholder={t('filter.search_platforms', 'Search platforms...')}
                        value={searchTerm}
                        onChange={(e) => onSearchChange(e.target.value)}
                        className="w-full bg-zinc-900/50 border border-zinc-800 text-white rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-chzzk/30 focus:border-chzzk transition-all placeholder-zinc-600"
                    />
                </div>
            </div>

            {filteredPlatforms.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-zinc-500 border border-dashed border-zinc-800 rounded-2xl bg-zinc-900/20">
                    <Inbox className="w-8 h-8 mb-3 text-zinc-700" />
                    <p className="text-sm">{t('settings.no_platforms_found', '검색된 플랫폼이 없습니다.')}</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {filteredPlatforms.map(cat => (
                        <PlatformConfigCard
                            key={cat}
                            platformId={cat}
                            providerMeta={providerMap[cat]}
                            configs={configs[cat] || []}
                            isExpanded={!!expandedPlatforms[cat]}
                            onToggle={onTogglePlatform}
                            formValues={formValues[cat] || {}}
                            updateField={updateField}
                            onShowGuide={onShowGuide}
                            isFetching={isFetching}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
