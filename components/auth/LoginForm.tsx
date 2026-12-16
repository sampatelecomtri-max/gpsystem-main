"use client"

import { useState, useTransition, useEffect } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { useForm } from "react-hook-form"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import {
  RefreshCw,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
  Building2,
  Landmark,
  MapPin,
  Shield,
  Users,
  Layers,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { login, resendTwoFactorCode } from "@/action/login"
import { DEFAULT_LOGIN_REDIRECT } from "@/routes"
import { useActiveGP } from "@/lib/hooks/use-active-gp"
import type { GPInfo } from "@/constants/gpinfor"
import { GPBadgeAvatar, GPSelectorField } from "./GPSelectorField"

const LoginSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email address" }),
  password: z.string().min(6, { message: "Password must be at least 6 characters" }),
  code: z.string().optional(),
  gpProfileId: z.string().optional().nullable(),
})

interface LoginFormProps {
  initialGp?: Partial<GPInfo> | null
  gpProfiles?: GPInfo[]
  defaultMode?: "portal" | "superadmin"
  layout?: "card" | "portal"
}

export default function LoginForm({
  initialGp,
  gpProfiles: initialGpProfiles,
  defaultMode = "portal",
  layout = "card",
}: LoginFormProps = {}) {
  const searchParams = useSearchParams()
  const { gpInfo, gpProfiles: fetchedGpProfiles, switchGp } = useActiveGP(initialGp)
  const availableGps =
    initialGpProfiles && initialGpProfiles.length > 0 ? initialGpProfiles : fetchedGpProfiles

  const urlMode = searchParams.get("mode") === "superadmin" ? "superadmin" : defaultMode
  const [loginMode, setLoginMode] = useState<"portal" | "superadmin">(urlMode)
  const isSuperAdminMode = loginMode === "superadmin"

  const [lastPortalGpId, setLastPortalGpId] = useState<string>(
    initialGp?.id || gpInfo.id || availableGps[0]?.id || ""
  )

  const [error, setError] = useState<string | undefined>("")
  const [success, setSuccess] = useState<string | undefined>("")
  const [isPending, startTransition] = useTransition()
  const [showTwoFactor, setShowTwoFactor] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [showVerificationDialog, setShowVerificationDialog] = useState(false)
  const [verificationMessage, setVerificationMessage] = useState("")
  const [isResending, setIsResending] = useState(false)
  const [emblemFailed, setEmblemFailed] = useState(false)

  const urlError =
    searchParams.get("error") === "OAuthAccountNotLinked"
      ? "Another account already exists with the same email address"
      : ""

  const form = useForm<z.infer<typeof LoginSchema>>({
    resolver: zodResolver(LoginSchema),
    defaultValues: {
      email: "",
      password: "",
      code: "",
      gpProfileId:
        urlMode === "superadmin"
          ? null
          : initialGp?.id || gpInfo.id || availableGps[0]?.id || undefined,
    },
  })

  const watchedGpId = form.watch("gpProfileId")
  const resolvedGpId = watchedGpId || lastPortalGpId || gpInfo.id || initialGp?.id
  const activeSelectedGp =
    availableGps.find((g) => g.id === resolvedGpId) ||
    (availableGps.length > 0 ? availableGps[0] : null)

  useEffect(() => {
    if (isSuperAdminMode) {
      form.setValue("gpProfileId", null)
      return
    }

    const fallbackId = lastPortalGpId || initialGp?.id || gpInfo.id || availableGps[0]?.id
    if (!form.getValues("gpProfileId") && fallbackId) {
      form.setValue("gpProfileId", fallbackId)
      setLastPortalGpId(fallbackId)
    }
  }, [isSuperAdminMode, lastPortalGpId, initialGp?.id, gpInfo.id, availableGps, form])

  const handleSelectGp = (gpId: string) => {
    setLastPortalGpId(gpId)
    form.setValue("gpProfileId", gpId)
    setError("")
    switchGp(gpId).catch(() => {})
  }

  const handleModeChange = (mode: "portal" | "superadmin") => {
    if (mode === loginMode || isLoading || isPending) return
    setLoginMode(mode)
    setError("")
    setSuccess("")
    setShowTwoFactor(false)
    form.setValue("code", "")
    if (mode === "superadmin") {
      form.setValue("gpProfileId", null)
    } else {
      const restoreId =
        lastPortalGpId || initialGp?.id || gpInfo.id || availableGps[0]?.id || undefined
      form.setValue("gpProfileId", restoreId)
    }
  }

  const onSubmit = async (values: z.infer<typeof LoginSchema>) => {
    setError("")
    setSuccess("")
    setIsLoading(true)

    const payload = isSuperAdminMode ? { ...values, gpProfileId: null } : values

    startTransition(() => {
      login(payload)
        .then((data) => {
          if (data && "error" in data) {
            if (showTwoFactor) {
              form.setValue("code", "")
            } else {
              form.setValue("password", "")
              form.setValue("code", "")
            }
            setError(data.error)
          } else if (data && "twoFactor" in data) {
            setShowTwoFactor(true)
          } else if (data && "success" in data) {
            const successData = data as { success: string; redirectUrl?: string }
            if (successData.success.includes("Confirmation email sent")) {
              setVerificationMessage(successData.success)
              setShowVerificationDialog(true)
            } else {
              setSuccess(successData.success)
              window.location.href = successData.redirectUrl ?? DEFAULT_LOGIN_REDIRECT
            }
          }
        })
        .catch(() => {
          if (showTwoFactor) {
            form.setValue("code", "")
          } else {
            form.setValue("password", "")
            form.setValue("code", "")
          }
          setError("Something went wrong. Please try again.")
        })
        .finally(() => setIsLoading(false))
    })
  }

  const handleResendCode = async () => {
    const email = form.getValues("email")
    if (!email) {
      setError("Email is required to resend code")
      return
    }

    setIsResending(true)
    setError("")
    setSuccess("")

    try {
      await resendTwoFactorCode(email)
      setSuccess("New verification code sent to your email")
    } catch {
      setError("Failed to resend code. Please try again.")
    } finally {
      setIsResending(false)
    }
  }

  const loginCard = (
    <Card
      className={cn(
        "w-full border border-slate-200/90 bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.12)] rounded-2xl overflow-hidden",
        layout === "card" ? "max-w-[440px]" : "max-w-full"
      )}
    >
      {/* Top Civic Accent Rule */}
      <div className="h-1 w-full bg-gradient-to-r from-orange-600 via-amber-500 to-orange-500" />

      <CardHeader className="space-y-4 px-6 sm:px-8 pt-6 pb-4 text-left">
        {/* Compact Brand Identity (shown in card layout or mobile portal view) */}
        <div
          className={cn(
            "flex items-center justify-between gap-3",
            layout === "portal" && "lg:hidden"
          )}
        >
          <Link
            href="/"
            className="flex items-center gap-2.5 min-w-0 hover:opacity-90 transition-opacity"
          >
            {isSuperAdminMode ? (
              <div className="h-10 w-10 rounded-xl bg-slate-900 text-orange-400 flex items-center justify-center shadow-sm flex-shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
            ) : activeSelectedGp ? (
              <GPBadgeAvatar gp={activeSelectedGp} size="md" />
            ) : (
              <div className="h-10 w-10 rounded-xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center flex-shrink-0">
                <Landmark className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">
                {isSuperAdminMode ? "Platform Console" : "e-Gram Panchayat"}
              </p>
              <p className="text-sm font-semibold text-slate-900 truncate">
                {isSuperAdminMode
                  ? "Multi-GP Administration"
                  : activeSelectedGp?.gpname || "Multi-GP Portal"}
              </p>
            </div>
          </Link>

          {!isSuperAdminMode && availableGps.length > 1 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 flex-shrink-0">
              <Layers className="h-3 w-3 text-orange-600" />
              Multi-GP
            </span>
          )}
        </div>

        {/* Mode Switcher */}
        <div
          role="tablist"
          aria-label="Login mode"
          className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 border border-slate-200/70"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isSuperAdminMode}
            disabled={isPending || isLoading}
            onClick={() => handleModeChange("portal")}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all",
              !isSuperAdminMode
                ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            <Building2
              className={cn(
                "h-3.5 w-3.5",
                !isSuperAdminMode ? "text-orange-600" : "text-slate-400"
              )}
            />
            GP Portal
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isSuperAdminMode}
            disabled={isPending || isLoading}
            onClick={() => handleModeChange("superadmin")}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all",
              isSuperAdminMode
                ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            <ShieldCheck
              className={cn(
                "h-3.5 w-3.5",
                isSuperAdminMode ? "text-orange-600" : "text-slate-400"
              )}
            />
            SuperAdmin
          </button>
        </div>

        {/* Title & Context */}
        <div className="space-y-1">
          <CardTitle className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {showTwoFactor
              ? "Two-Factor Verification"
              : isSuperAdminMode
              ? "SuperAdmin Sign In"
              : "Sign in to your account"}
          </CardTitle>
          <p className="text-xs sm:text-sm text-slate-500">
            {showTwoFactor
              ? `Enter the 6-digit verification code sent to ${form.getValues("email") || "your email"}`
              : isSuperAdminMode
              ? "Manage Gram Panchayat tenants, administrators, and global settings."
              : "Select your Gram Panchayat and enter your credentials to continue."}
          </p>
        </div>
      </CardHeader>

      <CardContent className="px-6 sm:px-8 pb-7 pt-1">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Multi-GP Selector or SuperAdmin Scope Notice */}
            {!showTwoFactor && (
              <>
                {!isSuperAdminMode ? (
                  availableGps.length > 0 ? (
                    <div className="pb-1">
                      <GPSelectorField
                        gpProfiles={availableGps}
                        value={form.watch("gpProfileId") || activeSelectedGp?.id || ""}
                        onChange={handleSelectGp}
                        disabled={isPending || isLoading}
                        label="Select Gram Panchayat"
                        placeholder="Choose your Gram Panchayat"
                      />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2.5">
                      <Building2 className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">No active Gram Panchayat found</p>
                        <p className="text-amber-800/80 mt-0.5">
                          Switch to SuperAdmin mode to create and activate your first Gram Panchayat.
                        </p>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 flex items-start gap-2.5">
                    <Shield className="h-4 w-4 text-orange-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-900">Global Multi-GP Scope</p>
                      <p className="text-slate-500 mt-0.5">
                        SuperAdmin accounts access all{" "}
                        {availableGps.length > 0 ? `${availableGps.length} active ` : ""}
                        Gram Panchayats without tenant lock.
                      </p>
                    </div>
                  </div>
                )}

                <div className="relative py-1">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-slate-100" />
                  </div>
                  <div className="relative flex justify-start">
                    <span className="bg-white pr-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Account Credentials
                    </span>
                  </div>
                </div>
              </>
            )}

            {(error || urlError) && (
              <div
                role="alert"
                className="bg-red-50/90 border border-red-200 rounded-xl p-3 flex gap-2.5 animate-in fade-in slide-in-from-top-1"
              >
                <AlertCircle className="h-4 w-4 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1 text-xs">
                  {error && <p className="font-semibold text-red-800">{error}</p>}
                  {urlError && (
                    <p className={cn("text-red-700/90", error && "mt-0.5")}>{urlError}</p>
                  )}
                </div>
              </div>
            )}

            {success && (
              <div className="bg-emerald-50/90 border border-emerald-200 rounded-xl p-3 flex gap-2.5 animate-in fade-in slide-in-from-top-1">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs font-medium text-emerald-800">{success}</p>
              </div>
            )}

            {showTwoFactor ? (
              <div className="space-y-4 pt-1">
                <FormField
                  control={form.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                        Verification Code
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="000000"
                          className="h-12 text-center font-mono tracking-[0.45em] text-lg font-semibold rounded-xl border-slate-200 focus-visible:ring-2 focus-visible:ring-orange-500/20 focus-visible:border-orange-500"
                          autoFocus
                          maxLength={6}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-xs" />
                    </FormItem>
                  )}
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTwoFactor(false)
                      setError("")
                      setSuccess("")
                      form.setValue("code", "")
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to sign in
                  </button>
                  <button
                    type="button"
                    disabled={isResending}
                    onClick={handleResendCode}
                    className="text-xs font-semibold text-orange-600 hover:text-orange-700 disabled:opacity-50 transition-colors"
                  >
                    {isResending ? (
                      <span className="inline-flex items-center gap-1">
                        <RefreshCw className="h-3 w-3 animate-spin" />
                        Resending...
                      </span>
                    ) : (
                      "Resend code"
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold text-slate-700">
                        Email Address
                      </FormLabel>
                      <FormControl>
                        <div className="relative group">
                          <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-orange-600 transition-colors pointer-events-none" />
                          <Input
                            placeholder="name@grampanchayat.gov.in"
                            type="email"
                            className="h-11 pl-10 rounded-xl border-slate-200 bg-white text-sm transition-all focus-visible:ring-2 focus-visible:ring-orange-500/20 focus-visible:border-orange-500"
                            disabled={isPending || isLoading}
                            autoComplete="email"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage className="text-xs" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="text-xs font-semibold text-slate-700">
                          Password
                        </FormLabel>
                        <Link
                          href="/auth/reset"
                          className="text-xs font-medium text-orange-600 hover:text-orange-700 transition-colors"
                        >
                          Forgot password?
                        </Link>
                      </div>
                      <FormControl>
                        <div className="relative group">
                          <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-orange-600 transition-colors pointer-events-none" />
                          <Input
                            placeholder="Enter your password"
                            type={showPassword ? "text" : "password"}
                            className="h-11 pl-10 pr-10 rounded-xl border-slate-200 bg-white text-sm transition-all focus-visible:ring-2 focus-visible:ring-orange-500/20 focus-visible:border-orange-500"
                            disabled={isPending || isLoading}
                            autoComplete="current-password"
                            {...field}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors p-1 rounded-md"
                            aria-label={showPassword ? "Hide password" : "Show password"}
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </FormControl>
                      <FormMessage className="text-xs" />
                    </FormItem>
                  )}
                />
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-11 text-sm font-semibold rounded-xl transition-all duration-200 mt-2 bg-orange-600 hover:bg-orange-700 text-white shadow-sm shadow-orange-600/20 group"
              disabled={isPending || isLoading}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  {showTwoFactor ? "Verifying code..." : "Signing in..."}
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  {showTwoFactor
                    ? "Verify & Continue"
                    : isSuperAdminMode
                    ? "Sign In as SuperAdmin"
                    : "Sign In to Portal"}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              )}
            </Button>

            <div className="pt-3 border-t border-slate-100 space-y-2.5 text-center">
              <p className="text-xs text-slate-500">
                Don&apos;t have an account?{" "}
                <Link
                  href="/auth/register"
                  className="text-orange-600 hover:text-orange-700 font-semibold hover:underline underline-offset-2"
                >
                  Register with GP Name
                </Link>
              </p>

              {layout === "portal" && (
                <div className="flex lg:hidden items-center justify-center gap-3 text-[11px] text-slate-400">
                  <Link href="/auth/adminlogin" className="hover:text-slate-700 transition-colors">
                    Admin Portal
                  </Link>
                  <span>·</span>
                  <Link href="/auth/stafflogin" className="hover:text-slate-700 transition-colors">
                    Staff Portal
                  </Link>
                </div>
              )}
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )

  const verificationDialog = (
    <Dialog open={showVerificationDialog} onOpenChange={setShowVerificationDialog}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-center text-xl font-bold text-slate-900">
            Verify Your Email
          </DialogTitle>
          <DialogDescription className="text-center text-slate-500">
            Check your inbox for a verification link
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center justify-center space-y-4 py-5">
          <div className="rounded-full bg-orange-50 border border-orange-100 p-4">
            <CheckCircle2 className="h-8 w-8 text-orange-600" />
          </div>
          <p className="text-center text-sm text-slate-900 font-medium">{verificationMessage}</p>
          <p className="text-center text-xs text-slate-500 max-w-xs">
            Please click the verification link in your email to activate your account before signing in.
          </p>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setShowVerificationDialog(false)}
            className="w-full rounded-xl"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  if (layout === "card") {
    return (
      <>
        {loginCard}
        {verificationDialog}
      </>
    )
  }

  return (
    <>
      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
        {/* Left Civic & Multi-GP Context Panel (Desktop) */}
        <aside className="hidden lg:flex lg:col-span-7 flex-col justify-between rounded-2xl bg-slate-900 text-white p-8 xl:p-10 shadow-2xl shadow-slate-900/15 border border-slate-800 relative overflow-hidden">
          {/* Architectural Background Accents */}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:28px_28px]" />
          <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-orange-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />

          {/* Top Branding & Headline */}
          <div className="relative space-y-6">
            <div className="flex items-center justify-between gap-4">
              <Link
                href="/"
                className="inline-flex items-center gap-3 group focus:outline-none"
              >
                <div className="h-11 w-11 rounded-xl bg-white/95 p-1.5 flex items-center justify-center shadow-md">
                  {!emblemFailed ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src="/assets/images/Emblem_of_West_Bengal.png"
                      alt="State Emblem"
                      className="h-full w-full object-contain"
                      onError={() => setEmblemFailed(true)}
                    />
                  ) : (
                    <Landmark className="h-6 w-6 text-slate-800" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-orange-400">
                    Panchayati Raj System
                  </p>
                  <p className="text-base font-bold text-white tracking-tight">
                    e-Gram Panchayat Portal
                  </p>
                </div>
              </Link>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 border border-orange-400/30 px-3 py-1 text-xs font-medium text-orange-200">
                <Layers className="h-3.5 w-3.5 text-orange-400" />
                Multi-GP Platform
              </span>
            </div>

            <div className="space-y-3 pt-2">
              <h1 className="text-3xl xl:text-4xl font-bold tracking-tight text-white leading-tight">
                {isSuperAdminMode
                  ? "Central Multi-GP Platform Administration"
                  : "Unified Digital Workspace for Every Gram Panchayat"}
              </h1>
              <p className="text-sm xl:text-base text-slate-300 leading-relaxed max-w-xl">
                {isSuperAdminMode
                  ? "Oversee all registered Gram Panchayats, onboard new GP portals, and manage administrative roles from a single command console."
                  : "Sign in to your designated Gram Panchayat workspace with tenant-isolated records, certificates, tenders, and public service workflows."}
              </p>
            </div>
          </div>

          {/* Middle Live Selected GP Card / SuperAdmin Summary */}
          <div className="relative my-8">
            {isSuperAdminMode ? (
              <div className="rounded-xl border border-white/10 bg-white/[0.06] backdrop-blur-sm p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-300">
                    <ShieldCheck className="h-4 w-4" />
                    Platform Administration
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    {availableGps.length} Active {availableGps.length === 1 ? "GP" : "GPs"}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="rounded-lg bg-slate-950/50 border border-white/10 p-3">
                    <p className="text-[11px] text-slate-400">Tenant Scope</p>
                    <p className="text-sm font-semibold text-white mt-0.5">All GPs</p>
                  </div>
                  <div className="rounded-lg bg-slate-950/50 border border-white/10 p-3">
                    <p className="text-[11px] text-slate-400">Active Portals</p>
                    <p className="text-sm font-semibold text-white mt-0.5">
                      {availableGps.length}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-950/50 border border-white/10 p-3">
                    <p className="text-[11px] text-slate-400">Access Level</p>
                    <p className="text-sm font-semibold text-orange-300 mt-0.5">SuperAdmin</p>
                  </div>
                </div>
              </div>
            ) : activeSelectedGp ? (
              <div className="rounded-xl border border-white/10 bg-white/[0.06] backdrop-blur-sm p-5 xl:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    Selected Gram Panchayat
                  </span>
                  <span className="rounded-md bg-white/10 border border-white/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-orange-300">
                    {activeSelectedGp.gpcode}
                  </span>
                </div>

                <div className="flex items-start gap-3.5">
                  <GPBadgeAvatar gp={activeSelectedGp} size="md" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold text-white leading-snug">
                      {activeSelectedGp.gpname}
                    </h2>
                    {activeSelectedGp.gpaddress && (
                      <p className="text-xs text-slate-300 mt-1 flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-orange-400 flex-shrink-0 mt-0.5" />
                        <span>{activeSelectedGp.gpaddress}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 border-t border-white/10 pt-3.5 text-xs">
                  <div>
                    <p className="text-[11px] text-slate-400">Block</p>
                    <p className="font-medium text-slate-100 truncate mt-0.5">
                      {activeSelectedGp.blockname || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">District</p>
                    <p className="font-medium text-slate-100 truncate mt-0.5">
                      {activeSelectedGp.district || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">
                      {activeSelectedGp.lgdCode ? "LGD Code" : "Subdivision"}
                    </p>
                    <p className="font-medium text-slate-100 truncate mt-0.5">
                      {activeSelectedGp.lgdCode || activeSelectedGp.subDivision || "—"}
                    </p>
                  </div>
                </div>

                {/* Quick Multi-GP Switcher Chips */}
                {availableGps.length > 1 && (
                  <div className="border-t border-white/10 pt-3.5 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Quick Switch GP ({availableGps.length} connected)</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {availableGps.slice(0, 4).map((gp) => {
                        const isActive = gp.id === activeSelectedGp.id
                        return (
                          <button
                            key={gp.id || gp.gpcode}
                            type="button"
                            disabled={isPending || isLoading}
                            onClick={() => gp.id && handleSelectGp(gp.id)}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all border",
                              isActive
                                ? "bg-orange-500 text-white border-orange-400 shadow-sm"
                                : "bg-white/5 text-slate-300 border-white/10 hover:bg-white/10 hover:text-white"
                            )}
                          >
                            <span className="truncate max-w-[140px]">
                              {gp.gpnameinshort || gp.gpname}
                            </span>
                            <span
                              className={cn(
                                "font-mono text-[10px]",
                                isActive ? "text-orange-100" : "text-slate-400"
                              )}
                            >
                              {gp.gpcode}
                            </span>
                          </button>
                        )
                      })}
                      {availableGps.length > 4 && (
                        <span className="inline-flex items-center px-2 py-1 text-[11px] text-slate-400">
                          +{availableGps.length - 4} more in selector
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-white/10 bg-white/[0.05] p-6 space-y-2">
                <p className="text-sm font-semibold text-white">Multi-GP Tenant Portal</p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  No active Gram Panchayat profiles are configured yet. Use SuperAdmin mode to set
                  up your first Gram Panchayat workspace.
                </p>
              </div>
            )}
          </div>

          {/* Bottom Trust Indicators & Direct Portal Links */}
          <div className="relative border-t border-white/10 pt-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-orange-400" />
                Tenant Isolated
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-orange-400" />
                Role-Based Access
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/auth/adminlogin"
                className="text-slate-300 hover:text-orange-300 transition-colors font-medium"
              >
                Admin Login
              </Link>
              <span className="text-slate-600">·</span>
              <Link
                href="/auth/stafflogin"
                className="text-slate-300 hover:text-orange-300 transition-colors font-medium"
              >
                Staff Login
              </Link>
            </div>
          </div>
        </aside>

        {/* Right Authentication Form Column */}
        <div className="lg:col-span-5 flex items-center justify-center">
          {loginCard}
        </div>
      </div>

      {verificationDialog}
    </>
  )
}
