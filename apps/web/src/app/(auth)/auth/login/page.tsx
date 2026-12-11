import LoginCard from "@/components/auth/LoginForm";
import config from "@/lib/config";

export default function LoginPage() {
    return (
        <div
            style={{ backgroundImage: `url(${config.default_bg_url})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
            className="flex min-h-dvh items-center justify-center p-4"
        >
            <LoginCard />
        </div>
    );
}