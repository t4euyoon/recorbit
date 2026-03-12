import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { PlatformIcon } from './PlatformIcon';
import { api, type ProviderMeta } from '../../services/api';

interface PlatformRadioGroupProps {
    selectedPlatform: string;
    onChange: (platformId: string) => void;
}

export function PlatformRadioGroup({ selectedPlatform, onChange }: PlatformRadioGroupProps) {
    const { t, i18n } = useTranslation();
    const currentLang = i18n.language.split('-')[0] || 'en';

    const { data: providers, isLoading } = useQuery<ProviderMeta[]>({
        queryKey: ['providers'],
        queryFn: api.getProviders,
        staleTime: 1000 * 60 * 10, // 10분 캐시
    });

    return (
        <div>
            {/* <label className="block text-xs font-medium text-zinc-500 mb-2 uppercase tracking-wider">
                {t('dashboard.platform')}
            </label> */}
            <div className="flex items-center gap-3">
                {isLoading ? (
                    // 로딩 스켈레톤
                    Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="flex flex-col items-center justify-center p-2 rounded-xl">
                            <div className="w-10 h-10 rounded-xl bg-zinc-800 animate-pulse mb-2" />
                            <div className="w-8 h-2 bg-zinc-800 rounded animate-pulse" />
                        </div>
                    ))
                ) : (
                    providers?.map((p) => (
                        <button
                            key={p.id}
                            onClick={(e) => {
                                e.preventDefault();
                                onChange(p.id);
                            }}
                            className={`group relative flex flex-col items-center justify-center p-2 rounded-xl transition-all ${selectedPlatform === p.id
                                ? 'bg-zinc-800 ring-2 ring-primary scale-105 shadow-lg shadow-zinc-900/50'
                                : 'hover:bg-zinc-800/80 hover:scale-105 opacity-50 grayscale hover:grayscale-0 hover:opacity-100'
                                }`}
                        >
                            <PlatformIcon platform={p.id} className="w-10 h-10 rounded-xl shadow-inner mb-2" />
                            <span className={`text-[10px] uppercase tracking-wider font-bold transition-colors ${selectedPlatform === p.id ? 'text-white' : 'text-zinc-500 group-hover:text-zinc-300'}`}>
                                {p.name[currentLang] || p.name['en'] || p.id}
                            </span>
                        </button>
                    ))
                )}
            </div>
        </div>
    );
}
