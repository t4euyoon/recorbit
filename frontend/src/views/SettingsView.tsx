import { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, type ConfigGroup, type ConfigResponse, type ProviderMeta } from '../services/api';

import { AutoSaveStatus, type SaveState } from '../components/settings/AutoSaveStatus';
import { GlobalSettingsSection } from '../components/settings/GlobalSettingsSection';
import { PlatformAccordionList } from '../components/settings/PlatformAccordionList';
import { ProviderGuideModal } from '../components/settings/ProviderGuideModal';

export function SettingsView() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();

    // Core State
    const [saveState, setSaveState] = useState<SaveState>('idle');
    const [formValues, setFormValues] = useState<Record<string, Record<string, string>>>({});

    // UI State
    const [searchTerm, setSearchTerm] = useState('');
    const [expandedPlatforms, setExpandedPlatforms] = useState<Record<string, boolean>>({});
    const [guideModal, setGuideModal] = useState<{ isOpen: boolean; title: string; content: string }>({ isOpen: false, title: '', content: '' });

    // Auto-save Refs
    const pendingChangesRef = useRef<Record<string, Record<string, string>>>({});
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const abortControllerRef = useRef<AbortController | null>(null);

    const { data: configs, isLoading, isFetching } = useQuery<ConfigGroup>({
        queryKey: ['configs'],
        queryFn: api.getConfigs,
    });

    const { data: providers } = useQuery<ProviderMeta[]>({
        queryKey: ['providers'],
        queryFn: api.getProviders,
        staleTime: 1000 * 60 * 10,
    });

    const providerMap = useMemo(() => {
        if (!providers) return {};
        return Object.fromEntries(providers.map(p => [p.id, p]));
    }, [providers]);

    useEffect(() => {
        if (configs) {
            const values: Record<string, Record<string, string>> = {};
            for (const [category, entries] of Object.entries(configs) as [string, ConfigResponse[]][]) {
                values[category] = {};
                for (const entry of entries) {
                    values[category][entry.config_key] = entry.is_sensitive ? '' : (entry.value ?? '');
                }
            }
            setFormValues(values);

            // Auto-expand providers with invalid configs
            const initiallyExpanded: Record<string, boolean> = {};
            for (const [category, entries] of Object.entries(configs) as [string, ConfigResponse[]][]) {
                if (category !== 'global' && entries.some((e: ConfigResponse) => e.config_status === 'invalid' || e.config_status === 'expired')) {
                    initiallyExpanded[category] = true;
                }
            }
            setExpandedPlatforms(prev => ({ ...prev, ...initiallyExpanded }));
        }
    }, [configs]);

    const triggerAutoSave = () => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        setSaveState('saving');

        timeoutRef.current = setTimeout(async () => {
            const changesToSave = pendingChangesRef.current;
            pendingChangesRef.current = {};

            if (Object.keys(changesToSave).length === 0) {
                setSaveState('idle');
                return;
            }

            if (abortControllerRef.current) abortControllerRef.current.abort();
            abortControllerRef.current = new AbortController();
            const signal = abortControllerRef.current.signal;

            try {
                const promises = Object.keys(changesToSave).map(category => {
                    const entries = Object.entries(changesToSave[category]).map(([k, v]) => ({ key: k, value: v }));
                    return api.updateConfigs(category, entries, signal);
                });
                await Promise.all(promises);

                setSaveState('saved');
                queryClient.invalidateQueries({ queryKey: ['configs'] }); // Refresh validations

                setTimeout(() => {
                    setSaveState(prev => prev === 'saved' ? 'idle' : prev);
                }, 2000);
            } catch (err: any) {
                if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
                console.error('Auto-save failed:', err);
                setSaveState('error');
                setTimeout(() => {
                    setSaveState(prev => prev === 'error' ? 'idle' : prev);
                }, 3000);
                queryClient.invalidateQueries({ queryKey: ['configs'] }); // Auto-rollback
            }
        }, 500);
    };

    const updateField = (category: string, key: string, value: string) => {
        setFormValues(prev => ({
            ...prev,
            [category]: {
                ...prev[category],
                [key]: value,
            },
        }));

        pendingChangesRef.current = {
            ...pendingChangesRef.current,
            [category]: {
                ...(pendingChangesRef.current[category] || {}),
                [key]: value,
            }
        };

        triggerAutoSave();
    };

    const togglePlatform = (id: string) => {
        setExpandedPlatforms(prev => ({
            ...prev,
            [id]: !prev[id]
        }));
    };

    const handleShowGuide = (title: string, content: string) => {
        setGuideModal({ isOpen: true, title, content });
    };

    if (isLoading) return (
        <div className="flex justify-center py-12 text-zinc-500 text-sm">{t('common.loading')}</div>
    );

    const platformCategories = Object.keys(configs || {}).filter(cat => cat !== 'global');

    return (
        <div className="w-full max-w-2xl mx-auto flex flex-col gap-8 font-sans pb-12 relative">
            <AutoSaveStatus saveState={saveState} />

            <GlobalSettingsSection
                configs={configs?.['global'] || []}
                formValues={formValues['global'] || {}}
                updateField={updateField}
            />

            <PlatformAccordionList
                platformCategories={platformCategories}
                configs={configs || {}}
                providerMap={providerMap}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                expandedPlatforms={expandedPlatforms}
                onTogglePlatform={togglePlatform}
                formValues={formValues}
                updateField={updateField}
                onShowGuide={handleShowGuide}
                isFetching={isFetching}
            />

            <ProviderGuideModal
                isOpen={guideModal.isOpen}
                onClose={() => setGuideModal(prev => ({ ...prev, isOpen: false }))}
                title={guideModal.title}
                content={guideModal.content}
            />
        </div>
    );
}
