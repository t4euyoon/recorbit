import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Shield, Eye, EyeOff, Layers, HelpCircle, Loader2, CircleCheck as CheckCircle, CircleAlert as AlertCircle, TriangleAlert, Minus, Plus } from 'lucide-react';
import type { ConfigResponse, ProviderMeta } from '../../services/api';

interface NumberInputProps {
    value: string;
    onChange: (val: string) => void;
    min?: number;
    max?: number;
    step?: number;
}

export function NumberInput({ value, onChange, min, max, step = 1 }: NumberInputProps) {
    const numValue = parseInt(value || '0', 10);

    const handleMinus = () => {
        const next = numValue - step;
        if (min !== undefined && next < min) return;
        onChange(next.toString());
    };

    const handlePlus = () => {
        const next = numValue + step;
        if (max !== undefined && next > max) return;
        onChange(next.toString());
    };

    return (
        <div className="flex h-12 w-full bg-zinc-900/50 border border-zinc-800 rounded-xl overflow-hidden shadow-inner backdrop-blur-sm transition-all focus-within:border-chzzk focus-within:ring-2 focus-within:ring-chzzk/30 hover:border-zinc-700">
            <button
                type="button"
                onClick={handleMinus}
                disabled={min !== undefined && numValue <= min}
                className="w-12 h-12 flex items-center justify-center text-zinc-400 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed border-r border-zinc-800/50"
            >
                <Minus className="w-4 h-4" />
            </button>
            <input
                type="number"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={e => onChange(e.target.value)}
                className="flex-1 bg-transparent text-center text-sm text-white focus:outline-none"
            />
            <button
                type="button"
                onClick={handlePlus}
                disabled={max !== undefined && numValue >= max}
                className="w-12 h-12 flex items-center justify-center text-zinc-400 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed border-l border-zinc-800/50"
            >
                <Plus className="w-4 h-4" />
            </button>
        </div>
    );
}

interface StatusBadgeProps {
    status: string;
    isLoading?: boolean;
}

export function StatusBadge({ status, isLoading }: StatusBadgeProps) {
    const { t } = useTranslation();

    if (isLoading) {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-500/15 text-zinc-400 border border-zinc-500/20">
                <Loader2 className="w-3 h-3 animate-spin" />
                {t('common.loading')}
            </span>
        );
    }

    if (status === 'valid') {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-500/15 text-green-400 border border-green-500/20">
                <CheckCircle className="w-3 h-3" />
                {t('settings.status_valid')}
            </span>
        );
    }
    if (status === 'invalid') {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/15 text-red-400 border border-red-500/20">
                <AlertCircle className="w-3 h-3" />
                {t('settings.status_invalid')}
            </span>
        );
    }
    if (status === 'expired') {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/20">
                <TriangleAlert className="w-3 h-3" />
                {t('settings.status_expired')}
            </span>
        );
    }
    return null;
}

interface ConfigFieldRendererProps {
    category: string;
    config: ConfigResponse;
    value: string;
    onChange: (category: string, key: string, value: string) => void;
    providerMeta?: ProviderMeta;
    isGlobal?: boolean;
    globalMeta?: { icon: any; type: 'text' | 'number' | 'radio'; options?: {value: string, label: string; activeClass?: string}[]; min?: number; max?: number; step?: number; desc?: string };
    isFetching?: boolean;
}

export function ConfigFieldRenderer({
    category,
    config,
    value,
    onChange,
    providerMeta,
    isGlobal,
    globalMeta,
    isFetching
}: ConfigFieldRendererProps) {
    const { t, i18n } = useTranslation();
    const currentLang = i18n.language.split('-')[0] || 'en';
    const [showSensitive, setShowSensitive] = useState(false);
    const [showHelp, setShowHelp] = useState(false);

    const handleChange = (val: string) => {
        onChange(category, config.config_key, val);
    };

    if (isGlobal && globalMeta) {
        const Icon = globalMeta.icon ?? Layers;
        const fieldType = globalMeta.type ?? 'text';

        return (
            <div className="w-full">
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1.5">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t(`settings.${config.config_key}`) !== `settings.${config.config_key}` ? t(`settings.${config.config_key}`) : config.config_key}</span>
                </label>
                {fieldType === 'number' ? (
                    <NumberInput
                        value={value}
                        onChange={handleChange}
                        min={globalMeta.min}
                        max={globalMeta.max}
                        step={globalMeta.step}
                    />
                ) : fieldType === 'radio' ? (
                    <div className="flex gap-2 w-full p-1 bg-zinc-900/80 border border-zinc-800 rounded-xl shadow-inner backdrop-blur-sm">
                        {globalMeta.options?.map(opt => {
                            const isActive = value === opt.value;
                            const activeStyle = opt.activeClass || 'bg-chzzk text-white shadow-md';
                            const inactiveStyle = 'text-zinc-400 hover:text-white hover:bg-zinc-800/50';
                            
                            return (
                                <button
                                    key={opt.value}
                                    onClick={() => handleChange(opt.value)}
                                    className={`flex-1 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-all duration-200 ${
                                        isActive ? activeStyle : inactiveStyle
                                    }`}
                                >
                                    {t(opt.label)}
                                </button>
                            );
                        })}
                    </div>
                ) : (
                    <input
                        type={fieldType}
                        min={globalMeta.min}
                        max={globalMeta.max}
                        value={value}
                        onChange={e => handleChange(e.target.value)}
                        className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-chzzk/30 focus:border-chzzk transition-all hover:border-zinc-700 shadow-inner backdrop-blur-sm"
                    />
                )}
                {globalMeta.desc && (
                    <p className="mt-1.5 text-[10px] text-zinc-500">{t(globalMeta.desc)}</p>
                )}
            </div>
        );
    }

    const schemaField = providerMeta?.config_schema?.find((f: any) => f.key === config.config_key);
    const fieldType = schemaField?.type ?? (config.is_sensitive ? 'sensitive' : 'text');
    const labelStr = schemaField?.label?.[currentLang] || schemaField?.label?.['en'] || config.config_key;
    const isInvalid = config.config_status === 'invalid' || config.config_status === 'expired';

    if (fieldType === 'sensitive') {
        return (
            <div className="w-full">
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1.5">
                    <Shield className="w-3.5 h-3.5" />
                    <span>{labelStr}</span>
                    {schemaField?.help_text && (
                        <button
                            onClick={() => setShowHelp(!showHelp)}
                            className={`p-0.5 rounded-full transition-colors ${showHelp ? 'text-chzzk bg-chzzk/10' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'}`}
                            title={t('settings.toggle_help', 'Toggle Help')}
                        >
                            <HelpCircle className="w-3.5 h-3.5" />
                        </button>
                    )}
                    {config.needs_validation && (
                        <StatusBadge
                            status={config.config_status}
                            isLoading={isFetching && !config.config_status}
                        />
                    )}
                </label>
                <div className="relative">
                    <input
                        type={showSensitive ? 'text' : 'password'}
                        value={value}
                        onChange={e => handleChange(e.target.value)}
                        placeholder={config.has_value
                            ? `●●●●●●●● (${t('settings.value_set')})`
                            : t('settings.cookie_placeholder', { label: labelStr })
                        }
                        className={`w-full bg-zinc-900/50 border rounded-xl px-4 py-3 pr-10 text-sm text-white placeholder-zinc-600 focus:outline-none focus:ring-2 transition-all font-mono hover:border-zinc-700 shadow-inner backdrop-blur-sm ${isInvalid && config.needs_validation
                            ? 'border-red-500/50 focus:ring-red-500/30 focus:border-red-500'
                            : 'border-zinc-800 focus:ring-chzzk/30 focus:border-chzzk'
                            }`}
                    />
                    <button
                        type="button"
                        onClick={() => setShowSensitive(!showSensitive)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors"
                    >
                        {showSensitive
                            ? <EyeOff className="w-4 h-4" />
                            : <Eye className="w-4 h-4" />
                        }
                    </button>
                </div>
                {schemaField?.description && (
                    <p className="mt-1.5 text-[10px] text-zinc-500">{schemaField.description[currentLang] || schemaField.description['en']}</p>
                )}
                {schemaField?.help_text && showHelp && (
                    <div className="mt-2 text-xs text-zinc-300 bg-zinc-950/50 border border-zinc-800/80 rounded-xl p-3 leading-relaxed animate-in slide-in-from-top-2 fade-in duration-200">
                        {schemaField.help_text[currentLang] || schemaField.help_text['en']}
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="w-full">
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1.5">
                <Layers className="w-3.5 h-3.5" />
                <span>{labelStr}</span>
                {schemaField?.help_text && (
                    <button
                        onClick={() => setShowHelp(!showHelp)}
                        className={`p-0.5 rounded-full transition-colors ${showHelp ? 'text-chzzk bg-chzzk/10' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'}`}
                        title={t('settings.toggle_help', 'Toggle Help')}
                    >
                        <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                )}
            </label>
            {fieldType === 'number' ? (
                <NumberInput
                    value={value}
                    onChange={handleChange}
                />
            ) : (
                <input
                    type={fieldType}
                    value={value}
                    onChange={e => handleChange(e.target.value)}
                    className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-chzzk/30 focus:border-chzzk transition-all hover:border-zinc-700 shadow-inner backdrop-blur-sm"
                />
            )}
            {schemaField?.description && (
                <p className="mt-1.5 text-[10px] text-zinc-500">{schemaField.description[currentLang] || schemaField.description['en']}</p>
            )}
            {schemaField?.help_text && showHelp && (
                <div className="mt-2 text-xs text-zinc-300 bg-zinc-950/50 border border-zinc-800/80 rounded-xl p-3 leading-relaxed animate-in slide-in-from-top-2 fade-in duration-200">
                    {schemaField.help_text[currentLang] || schemaField.help_text['en']}
                </div>
            )}
        </div>
    );
}
