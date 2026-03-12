import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, type Streamer } from '../services/api';
import { Loader2, CircleAlert as AlertCircle, Users, Search, Filter, Radio, PowerOff } from 'lucide-react';
import { StreamerList } from '../components/streamers/StreamerList';
import { AddStreamerModal } from '../components/streamers/AddStreamerModal';
import { PlatformIcon } from '../components/common/PlatformIcon';

interface StreamersViewProps {
    onViewLogs: (s: Streamer) => void;
}

type SortOption = 'added' | 'name';

export function StreamersView({ onViewLogs }: StreamersViewProps) {
    const { t, i18n } = useTranslation();
    const currentLang = i18n.language.split('-')[0] || 'en';
    const [sort, setSort] = useState<SortOption>('added');

    // Filter states
    const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('all');
    const [filterPlatform, setFilterPlatform] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState('');

    const { data: streamersItems, isLoading, error } = useQuery<Streamer[]>({
        queryKey: ['streamers'],
        queryFn: api.getStreamers,
    });

    const { data: providers } = useQuery({
        queryKey: ['providers'],
        queryFn: api.getProviders,
    });

    let streamers = streamersItems ? [...streamersItems] : [];

    // Apply Filters
    if (filterActive === 'active') {
        streamers = streamers.filter(s => s.IsActive);
    } else if (filterActive === 'inactive') {
        streamers = streamers.filter(s => !s.IsActive);
    }

    if (filterPlatform !== 'all') {
        streamers = streamers.filter(s => s.Platform === filterPlatform);
    }

    if (searchQuery.trim() !== '') {
        const lowerQuery = searchQuery.toLowerCase();
        streamers = streamers.filter(s => s.StreamerName.toLowerCase().includes(lowerQuery));
    }

    // Sorting logic
    if (sort === 'name') {
        streamers.sort((a, b) => a.StreamerName.localeCompare(b.StreamerName));
    } else {
        // 'added' is default, assuming ID represents chronological added order
        streamers.sort((a, b) => b.ID - a.ID);
    }

    return (
        <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white mb-1">{t('dashboard.streamers', 'Streamers')}</h1>
                    <p className="text-zinc-400 text-sm">{t('dashboard.streamers_desc', 'Manage all your tracked streamers.')}</p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-1 flex">
                        <button
                            onClick={() => setSort('added')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${sort === 'added' ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                            {t('sort.added', 'Latest')}
                        </button>
                        <button
                            onClick={() => setSort('name')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${sort === 'name' ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                            {t('sort.name', 'Name')}
                        </button>
                    </div>
                    <AddStreamerModal streamers={streamersItems || []} />
                </div>
            </div>

            {/* Filter Toolbar */}
            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-4">
                {/* Search */}
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input
                        type="text"
                        placeholder={t('filter.search_placeholder', 'Search streamer name...')}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-zinc-950/50 border border-zinc-800 text-white rounded-xl pl-9 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-chzzk/30 focus:border-chzzk transition-all text-sm placeholder-zinc-600"
                    />
                </div>

                {/* Filters */}
                <div className="flex items-center gap-3 overflow-x-auto pb-1 sm:pb-0">
                    <div className="flex items-center gap-4">
                        <Filter className="w-4 h-4 text-zinc-500 hidden sm:block shrink-0" />

                        {/* Active Filter */}
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-zinc-500 hidden md:block">
                                {t('filter.group_record_status', 'Record Status')}
                            </span>
                            <div className="flex bg-zinc-950/50 border border-zinc-800 rounded-xl p-1 gap-1 shrink-0">
                                <button
                                    onClick={() => setFilterActive(filterActive === 'active' ? 'all' : 'active')}
                                    className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold ${filterActive === 'active' ? 'bg-emerald-500/20 text-emerald-400' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'}`}
                                >
                                    <Radio className={`w-3.5 h-3.5 ${filterActive === 'active' ? 'animate-pulse' : ''}`} />
                                    {t('filter.active_only')}
                                </button>
                                <button
                                    onClick={() => setFilterActive(filterActive === 'inactive' ? 'all' : 'inactive')}
                                    className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold ${filterActive === 'inactive' ? 'bg-zinc-800 text-zinc-300' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'}`}
                                >
                                    <PowerOff className="w-3.5 h-3.5" />
                                    {t('filter.inactive_only')}
                                </button>
                            </div>
                        </div>

                        {/* Platform Filter */}
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-zinc-500 hidden md:block">
                                {t('filter.group_platform', 'Platform')}
                            </span>
                            <div className="flex bg-zinc-950/50 border border-zinc-800 rounded-xl p-1 gap-1 shrink-0">
                                {(providers ?? []).map(p => (
                                    <button
                                        key={p.id}
                                        onClick={() => setFilterPlatform(filterPlatform === p.id ? 'all' : p.id)}
                                        className={`p-1.5 rounded-lg transition-all flex items-center justify-center ${filterPlatform === p.id ? 'bg-zinc-800 ring-1 ring-zinc-700 opacity-100 grayscale-0' : 'opacity-40 hover:opacity-100 hover:bg-zinc-800 grayscale hover:grayscale-0'}`}
                                        title={p.name?.[currentLang] || p.name?.['en'] || p.id}
                                    >
                                        <PlatformIcon platform={p.id} className="w-4 h-4 rounded-sm" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <Loader2 className="w-8 h-8 text-chzzk animate-spin" />
                    <p className="text-zinc-500 text-sm animate-pulse">{t('common.loading')}</p>
                </div>
            ) : error ? (
                <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-8 text-center max-w-lg mx-auto">
                    <AlertCircle className="w-6 h-6 text-red-500 mx-auto mb-4" />
                    <p className="text-red-500 font-medium">{t('log.error')}</p>
                </div>
            ) : streamers.length === 0 ? (
                <div className="text-center py-20 px-6 border-2 border-dashed border-zinc-900 rounded-3xl bg-zinc-900/20">
                    <div className="bg-zinc-900/50 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <Users className="w-8 h-8 text-zinc-700" />
                    </div>
                    <h3 className="text-zinc-400 font-medium mb-1">{t('dashboard.no_streamers')}</h3>
                    <p className="text-zinc-600 text-sm">{t('dashboard.no_streamers_desc')}</p>
                </div>
            ) : (
                <StreamerList streamers={streamers} onViewLogs={onViewLogs} />
            )}
        </div>
    );
}
