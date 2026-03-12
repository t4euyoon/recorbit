import { useTranslation } from 'react-i18next';


export function LoginBrand() {
    const { t } = useTranslation();
    return (
        <div className="flex flex-col items-center mb-10">
            <div className="bg-zinc-900/50 p-6 rounded-3xl shadow-2xl shadow-chzzk/5 mb-6 transform hover:scale-105 transition-transform duration-500">
                <img src="/recorbit.svg" alt="Recorbit Logo" className="w-24 h-24 drop-shadow-[0_0_15px_rgba(0,255,163,0.3)]" />
            </div>
            <h1 className="text-4xl font-extrabold text-white tracking-tight">Recorbit</h1>
            <p className="text-zinc-500 mt-2 text-sm font-medium uppercase tracking-widest">
                {t('login.management_system', 'Management System')}
            </p>
        </div>
    );
}
