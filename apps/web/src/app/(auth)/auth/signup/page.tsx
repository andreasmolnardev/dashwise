import SignupCard from "@/components/auth/SignupForm";
import { getAppInfoAction } from '@/lib/apiClient';
import config from "@/lib/config";
import { useEffect, useState } from "react";

export default function SignupPage() {
    const [disableUserSignup, setDisableUserSignup] = useState(false);


    useEffect(() => {
        (async () => {
            try {
                const data = await getAppInfoAction();
                if (data?.userSignupDisabled) setDisableUserSignup(true);
            } catch (err) {
                console.error("Update check failed:", err);
            }
        })();

        return undefined;
    }, []);


    if (disableUserSignup) {
        return (<div className="flex min-h-dvh items-center justify-center p-4">Signup has been disabled by the admin</div>)
    }
    return (
        <div
            style={{ backgroundImage: `url(${config.default_bg_url})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
            className="flex min-h-dvh items-center justify-center p-4"
        >   <SignupCard />
        </div>
    );
}