"use client"

import { Link, useNavigate } from "react-router-dom"
import { useEffect, useRef, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { getAppConfigAction } from '@/lib/apiClient';
import { deviceCodeSocketUrl, loginUserAction, validateAuthTokenAction } from '@/lib/apiClient';
import useAuth from "@/context/useAuth"
import { useNotification } from "@/context/NotificationContext"
import { queryKeys } from "@/lib/queryClient";
import { setClientSessionId } from "@/lib/session";

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

export default function LoginCard() {
  const navigate = useNavigate()
  const { token, setAuth } = useAuth();
  const { notify } = useNotification();
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [totp, setTotp] = useState("")
  const [loginStep, setLoginStep] = useState<"credentials" | "totp">("credentials")
  const [deviceCode, setDeviceCode] = useState<string | null>(null)
  const deviceSocket = useRef<WebSocket | null>(null)
  const appConfigQuery = useQuery({ queryKey: queryKeys.appConfig, queryFn: getAppConfigAction });
  const enableSSO = appConfigQuery.data?.enableSSO ?? false;
  const loginMutation = useMutation({ mutationFn: loginUserAction });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("sso") !== "failed") return;
    notify({ title: "SSO sign-in failed", description: "The identity provider could not sign you in. Try again or contact your administrator.", variant: "error" });
    window.history.replaceState(null, "", "/auth/login");
  }, [notify]);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let disposed = false;

    // React Strict Mode replays effects in development. Defer the connection
    // one task so the replay cleanup can cancel before opening a socket that
    // would immediately be closed while its handshake is still in progress.
    const connectTimer = window.setTimeout(() => {
      if (disposed) return;
      socket = new WebSocket(deviceCodeSocketUrl());
      deviceSocket.current = socket;
      socket.onmessage = (event) => {
        if (disposed) return;
        const message = JSON.parse(event.data);
        if (message.type === "device-code") {
          setDeviceCode(message.code);
          socket?.send(JSON.stringify({ type: "authenticate", requestId: message.requestId, secret: message.secret }));
        }
        if (message.type === "approved") {
          setClientSessionId(message.sessionId);
          setAuth(message.user, message.token);
          notify({ title: "Device approved", description: "Redirecting...", variant: "success" });
          setTimeout(() => navigate("/home"), 500);
        }
        if (message.type === "error") {
          notify({ title: "Device login failed", description: message.message, variant: "error" });
        }
      };
      socket.onerror = () => {
        if (!disposed) {
          notify({ title: "Device login failed", description: "Unable to start device login", variant: "error" });
        }
      };
    }, 0);

    return () => {
      disposed = true;
      window.clearTimeout(connectTimer);
      if (deviceSocket.current === socket) deviceSocket.current = null;
      if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
    };
  }, [navigate, notify, setAuth]);


  useEffect(() => {
    const loginToken = new URLSearchParams(window.location.search).get("loginToken");
    const tokenToCheck = loginToken || token;
    if (!tokenToCheck) return;

    let active = true;
    void validateAuthTokenAction({ token: tokenToCheck }).then((result) => {
      if (!active) return;
      setClientSessionId(result.sessionId);
      setAuth(result.user, result.token || tokenToCheck);
      navigate("/home", { replace: true });
    }).catch(() => {
      if (active && loginToken) {
        notify({ title: "Development login failed", description: "This login link is invalid or expired. Restart the backend and use its latest link.", variant: "error" });
      }
    });

    return () => { active = false; };
  }, [navigate, notify, setAuth, token]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    try {
      const { token: newToken, sessionId, user } = await loginMutation.mutateAsync({
        email,
        password,
        ...(loginStep === "totp" ? { totp: totp.trim() } : {}),
      }) as { token: string; sessionId: string; user: import("@dashwise/types/sdk").AuthUserRecord };
      setClientSessionId(sessionId);
      setAuth(user, newToken);

      notify({ title: "Login successful", description: "Redirecting to home...", variant: "success" });
      setTimeout(() => {
        setEmail("");
        setPassword("");
        setTotp("");
        navigate("/home");
      }, 2000);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Login failed";
      if (loginStep === "credentials" && message.toLowerCase().includes("totp code required")) {
        setTotp("");
        setLoginStep("totp");
        return;
      }
      notify({
        title: loginStep === "totp" ? "Verification failed" : "Login failed",
        description: message,
        variant: "error",
      });
    }
  }


  return (
    <Card className="w-full max-w-sm frosted text-foreground backdrop-saturate-90 backdrop-brightness-90">
      <CardHeader>
        <CardTitle>{loginStep === "totp" ? "Verify 2FA Code" : "Welcome back to Dashwise!"}</CardTitle>
        <CardDescription className="text-muted-foreground">
          {loginStep === "totp"
            ? "Enter the code from your authenticator app to finish signing in."
            : "Login using your credentials below."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleLogin} className="flex flex-col gap-6">
          <div key={loginStep} className="flex flex-col gap-6 animate-in fade-in-0 zoom-in-95 duration-300">
            {loginStep === "credentials" ? (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="m@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="frosted"
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <div className="flex items-center">
                    <Label htmlFor="password">Password</Label>
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          variant="link"
                          type="button"
                          className="ml-auto inline-block h-auto p-0 text-sm underline-offset-4 hover:underline"
                        >
                          Forgot your password?
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-[425px] frosted text-foreground">
                        <DialogHeader>
                          <DialogTitle>Problems Authenticating?</DialogTitle>
                          <div>
                            <h3 className="font-semibold">If you're a user...</h3>
                            <p className="text-(--text-on-frosted)">Contact your admin.</p>
                          </div>
                          <div>
                            <h3 className="font-semibold">If you're an admin...</h3>
                            <p className="text-(--text-on-frosted)">
                              Ask your Dashwise administrator to reset your account password.
                            </p>
                          </div>
                        </DialogHeader>
                      </DialogContent>
                    </Dialog>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="frosted"
                    required
                  />
                </div>
                <p className="text-sm text-muted-foreground">Or login using Device Code <strong>{deviceCode ?? "connecting..."}</strong></p>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Authenticator verification for {email}.</p>
                <div className="grid gap-2">
                  <Label htmlFor="totp">Authenticator code</Label>
                  <Input
                    id="totp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="123456"
                    value={totp}
                    onChange={(e) => setTotp(e.target.value)}
                    className="frosted"
                    required
                    autoFocus
                  />
                </div>
                <Button type="button" variant="link" className="self-start p-0" onClick={() => { setTotp(""); setLoginStep("credentials"); }}>
                  Back to login
                </Button>
              </>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
            {loginMutation.isPending
              ? loginStep === "totp" ? "Verifying..." : "Logging in..."
              : loginStep === "totp" ? "Verify code" : "Login"}
          </Button>
        </form>
      </CardContent>
      {loginStep === "credentials" && (
        <CardFooter className="-mt-4 flex-col gap-2">
          <Button asChild variant="outline" className="w-full frosted">
            <Link to="/auth/signup">Sign up instead</Link>
          </Button>

          {enableSSO === true && (
            <Button asChild variant="outline" className="w-full frosted">
              <a href="/api/v1/auth/sso">Use SSO</a>
            </Button>
          )}

          {import.meta.env.DEV && (
            <Button
              type="button"
              variant="ghost"
              className="w-full text-xs text-muted-foreground hover:text-foreground"
              onClick={() => {
                sessionStorage.setItem("dashwise_local_mockup", "1");
                window.location.assign("/home");
              }}
            >
              Open local mockup (development only)
            </Button>
          )}
        </CardFooter>
      )}
    </Card>
  )
}
