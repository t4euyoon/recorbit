import { useTranslation } from 'react-i18next';
import { LoginBrand } from '../components/auth/LoginBrand';
import { LoginForm } from '../components/auth/LoginForm';

export function LoginView() {
    const { t } = useTranslation();

    return (
        <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-6 selection:bg-chzzk/30">
            <div className="w-full max-w-md animate-in fade-in zoom-in duration-500">
                <LoginBrand />
                <LoginForm />

                <p className="text-center mt-10 text-zinc-600 text-xs">
                    {t('login.protected_info')}
                </p>
            </div>
        </div>
    );
}
