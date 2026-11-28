"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { HandCoins, CheckCircle2, Loader2 } from "lucide-react";
import GuestGuard from "@/components/auth/GuestGuard";
import {
  useAuth,
  getAuthErrorMessage,
  getAuthFieldErrors,
} from "@/context/AuthContext";

export default function RegisterPage() {
  const { register } = useAuth();
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phoneNumber, setPhoneNumber] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [passwordConfirmation, setPasswordConfirmation] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]>
  >({});

  const benefits = [
    "Free account for Zambian savings groups",
    "Manage multiple groups in one place",
    "Contribution tracking in Kwacha",
    "Auditable loans and repayments",
  ];

  const validateClient = (): boolean => {
    const errors: Record<string, string[]> = {};

    if (!firstName.trim()) errors.first_name = ["First name is required."];
    if (!lastName.trim()) errors.last_name = ["Last name is required."];
    if (!email.trim()) errors.email = ["Email address is required."];
    if (!phoneNumber.trim())
      errors.phone_number = ["Mobile number is required."];
    if (!password) errors.password = ["Password is required."];
    else if (password.length < 8)
      errors.password = ["Password must be at least 8 characters."];
    else if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
      errors.password = ["Password must include letters and numbers."];
    if (password !== passwordConfirmation)
      errors.password_confirmation = ["Passwords do not match."];

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    setFieldErrors({});

    if (!validateClient()) return;

    setSubmitting(true);
    try {
      await register({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        phone_number: phoneNumber.trim(),
        password,
        password_confirmation: passwordConfirmation,
      });
    } catch (error) {
      setFieldErrors(getAuthFieldErrors(error) ?? {});
      setFormError(
        getAuthErrorMessage(
          error,
          "Unable to create your account. Please review the form and try again."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fieldError = (name: string) => fieldErrors[name]?.[0];

  return (
    <GuestGuard>
      <div className="min-h-screen bg-brand-50/40 px-4 py-10">
        <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-2 lg:items-center">
          <div className="hidden lg:block">
            <Link href="/" className="mb-8 flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-kwacha text-white">
                <HandCoins className="h-5 w-5" />
              </div>
              <span className="text-xl font-bold">BantuSave</span>
            </Link>

            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
              Start saving together with BantuSave
            </h1>
            <p className="mt-4 text-muted-foreground">
              Join Zambians using BantuSave to organise village banking groups,
              women&apos;s circles, and community savings.
            </p>

            <ul className="mt-8 space-y-3">
              {benefits.map((b) => (
                <li key={b} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-kwacha" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="mb-6 flex items-center justify-center lg:hidden">
              <Link href="/" className="flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-kwacha text-white">
                  <HandCoins className="h-5 w-5" />
                </div>
                <span className="text-xl font-bold">BantuSave</span>
              </Link>
            </div>

            <Card>
              <form onSubmit={handleSubmit}>
                <CardHeader>
                  <CardTitle className="text-xl">Create your account</CardTitle>
                  <CardDescription>
                    It takes less than 2 minutes. Start with your personal
                    details.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {formError && (
                    <div
                      role="alert"
                      className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                    >
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First name</Label>
                      <Input
                        id="firstName"
                        placeholder="Chisomo"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        disabled={submitting}
                        aria-invalid={Boolean(fieldErrors.first_name)}
                      />
                      {fieldError("first_name") && (
                        <p className="text-xs text-red-600">
                          {fieldError("first_name")}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last name</Label>
                      <Input
                        id="lastName"
                        placeholder="Banda"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        disabled={submitting}
                        aria-invalid={Boolean(fieldErrors.last_name)}
                      />
                      {fieldError("last_name") && (
                        <p className="text-xs text-red-600">
                          {fieldError("last_name")}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Email address</Label>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.co.zm"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={submitting}
                      aria-invalid={Boolean(fieldErrors.email)}
                    />
                    {fieldError("email") && (
                      <p className="text-xs text-red-600">
                        {fieldError("email")}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone">Mobile number (Zambia)</Label>
                    <Input
                      id="phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+260 97 000 0000"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      disabled={submitting}
                      aria-invalid={Boolean(fieldErrors.phone_number)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Used for group reminders and contributions.
                    </p>
                    {fieldError("phone_number") && (
                      <p className="text-xs text-red-600">
                        {fieldError("phone_number")}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={submitting}
                      aria-invalid={Boolean(fieldErrors.password)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Use at least 8 characters with letters and numbers.
                    </p>
                    {fieldError("password") && (
                      <p className="text-xs text-red-600">
                        {fieldError("password")}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="passwordConfirmation">
                      Confirm password
                    </Label>
                    <Input
                      id="passwordConfirmation"
                      type="password"
                      autoComplete="new-password"
                      value={passwordConfirmation}
                      onChange={(e) => setPasswordConfirmation(e.target.value)}
                      disabled={submitting}
                      aria-invalid={Boolean(fieldErrors.password_confirmation)}
                    />
                    {fieldError("password_confirmation") && (
                      <p className="text-xs text-red-600">
                        {fieldError("password_confirmation")}
                      </p>
                    )}
                  </div>
                </CardContent>
                <CardFooter className="flex flex-col gap-3">
                  <Button
                    type="submit"
                    className="w-full"
                    variant="success"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating account…
                      </>
                    ) : (
                      "Create account"
                    )}
                  </Button>
                  <p className="text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <Link
                      href="/login"
                      className="font-medium text-kwacha hover:underline"
                    >
                      Log in
                    </Link>
                  </p>
                </CardFooter>
              </form>
            </Card>
          </div>
        </div>
      </div>
    </GuestGuard>
  );
}
