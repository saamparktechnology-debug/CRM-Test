"use client";

import * as React from "react";
import {
  MessageCircle,
  ShieldAlert,
  ExternalLink,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";
import { usePermissionStore } from "@/store/usePermissionStore";

export default function WhatsAppPanelPage() {
  const { user } = useAuthStore();
  const { isModuleAllowed } = usePermissionStore();

  const isSuperAdmin = user?.role === "Super Admin";
  const isPermittedAdmin =
    user?.role === "Admin" && isModuleAllowed(user, "WhatsApp Panel");
  const hasAccess = Boolean(user && (isSuperAdmin || isPermittedAdmin));

  const fallbackUrl =
    process.env.NEXT_PUBLIC_WHATSAPP_PANEL_URL || "/whatsapp-panel/dashboard";
  const [iframeSrc, setIframeSrc] = React.useState<string>("");
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const [iframeKey, setIframeKey] = React.useState(0);

  const connectSso = React.useCallback(async () => {
    if (!hasAccess) return;
    setLoading(true);
    setError(null);
    try {
      const res: any = await api.post("/whatsapp-panel/sso", {});
      const ssoUrl = res?.data?.ssoUrl || res?.ssoUrl;
      if (ssoUrl) {
        setIframeSrc(ssoUrl);
        setIframeKey((k) => k + 1);
      } else {
        setError(res?.message || "Failed to initialize WhatsApp Panel session.");
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to connect WhatsApp Panel SSO."
      );
    } finally {
      setLoading(false);
    }
  }, [hasAccess]);

  React.useEffect(() => {
    if (hasAccess) {
      connectSso();
    } else {
      setLoading(false);
    }
  }, [hasAccess, connectSso]);

  if (!hasAccess) {
    return (
      <div className="max-w-2xl mx-auto mt-12 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-4 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Access Restricted
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          The <strong>WhatsApp Panel</strong> module is restricted to{" "}
          <strong>Super Admin</strong> and <strong>Admin</strong> users with
          explicit module permission.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto p-3 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              WhatsApp Panel
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              WhatsApp Business API Inbox, Broadcasts, Contacts &amp; Automations
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {isSuperAdmin ? "Super Admin Access" : "Permitted Admin Access"}
          </span>

          <button
            type="button"
            onClick={connectSso}
            disabled={loading}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Reload Panel
          </button>

          <a
            href={fallbackUrl}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm inline-flex items-center gap-1.5 transition-colors"
          >
            Open in New Tab <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Embedded Auto-Authenticated Panel */}
      {loading ? (
        <div className="h-[78vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
          <p className="text-sm font-medium">
            Connecting your WhatsApp Panel session...
          </p>
        </div>
      ) : error ? (
        <div className="p-8 rounded-2xl border border-amber-500/30 bg-amber-500/5 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Could not auto-connect WhatsApp Panel
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            {error}
          </p>
          <button
            type="button"
            onClick={connectSso}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
          >
            Retry Connection
          </button>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <iframe
            key={iframeKey}
            src={iframeSrc}
            title="WhatsApp Panel"
            className="w-full h-[80vh] border-0"
            allow="microphone"
          />
        </div>
      )}
    </div>
  );
}
