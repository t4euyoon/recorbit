import { Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function LoginBrand() {
    const { t } = useTranslation();
    return (
        <div className="flex flex-col items-center mb-10">
            <div className="bg-chzzk p-3 rounded-2xl shadow-2xl shadow-chzzk/20 mb-4 transform hover:rotate-6 transition-transform">
                <Video className="w-8 h-8 text-black" />
            </div>
            <h1 className="text-3xl font-bold text-white tracking-tight">Recorbit</h1>
            <p className="text-zinc-500 mt-2 text-sm font-medium uppercase tracking-widest">
                {t('login.management_system', 'Management System')}
            </p>
        </div>
    );
}
