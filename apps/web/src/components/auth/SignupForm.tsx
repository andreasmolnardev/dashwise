"use client"

import { Link, useNavigate } from "react-router-dom"
import { useEffect, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { getAppConfigAction } from '@/lib/apiClient';
import { signupUserAction, validateAuthTokenAction } from '@/lib/apiClient';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faCircleCheck, faExclamationTriangle } from "@fortawesome/free-solid-svg-icons"
import config from "@/lib/config";
import { queryKeys } from "@/lib/queryClient";

export default function SignupCard() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const navigate = useNavigate()
  const appConfigQuery = useQuery({ queryKey: queryKeys.appConfig, queryFn: getAppConfigAction });
  const enableSSO = appConfigQuery.data?.enableSSO ?? false;
  const signupMutation = useMutation({ mutationFn: signupUserAction });

  //on load: check for existing auth, validate using /api/v1/auth/validate-auth endpoint if returned success to /home
  useEffect(() => {
    const validateAuth = async () => {
      const token = localStorage.getItem('dashwise_token');
      if (!token) return;

      try {
        await validateAuthTokenAction({ token });
        navigate("/home");
      } catch (err) {
        // ignore
      }
    };

    validateAuth();
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!email || !password || !confirmPassword) {
      setError("All fields are required")
      return
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match")
      return
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters")
      return
    }

    try {
      await signupMutation.mutateAsync({ _name: name, email, password, passwordConfirm: confirmPassword });
      setSuccess("Redirecting to login...")

      setTimeout(() => {
        // Clear the form fields
        setName("")
        setEmail("")
        setPassword("")
        setConfirmPassword("")

        navigate("/auth/login")
      }, 2000)
    } catch (err) {
      console.error("Signup request failed:", err)
      setError((err as any)?.message || "Network error")
    }
  }


  return (
    <Card className="auth-card w-full max-w-md frosted text-foreground">
      <CardHeader>
        <img src="/dashwise-icon.svg" className="mb-3 size-11" alt="" />
        <CardTitle className="text-2xl font-semibold">Welcome to {config.instance_name || "Dashwise"}!</CardTitle>
        <CardDescription>
          Let's get started by creating an account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {error && (
            <Alert variant="destructive">
              <FontAwesomeIcon icon={faExclamationTriangle}></FontAwesomeIcon>
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert>
              <FontAwesomeIcon icon={faCircleCheck}></FontAwesomeIcon>
              <AlertTitle>Success!</AlertTitle>
              <AlertDescription>{success}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              type="text"
              placeholder="John Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email" autoComplete="email"
              placeholder="me@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password" autoComplete="new-password"
              placeholder="*********"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="confirm-password">Confirm password</Label>
            <Input
              id="confirm-password"
              type="password" autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={signupMutation.isPending}>
            {signupMutation.isPending ? "Creating account..." : "Create account"}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex-col gap-2">
        <Button asChild variant="outline" className="w-full">
          <Link to="/auth/login">Sign in instead</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}
