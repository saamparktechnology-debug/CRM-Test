"use client";

import * as React from "react";
import {
  MessageCircle,
  ShieldAlert,
  ExternalLink,
  RefreshCw,
  Database,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { usePermissionStore } from "@/store/usePermissionStore";

export default function WhatsAppPanelPage() {
  const { user } = useAuthStore();
  const { isModuleAllowed } = usePermissionStore();

  const isSuperAdmin = user?.role === "Super Admin";
  const isPermittedAdmin =
    user?.role === "Admin" && isModuleAllowed(user, "WhatsApp Panel");
  const hasAccess = Boolean(user && (isSuperAdmin || isPermittedAdmin));

  const panelUrl =
    process.env.NEXT_PUBLIC_WHATSAPP_PANEL_URL || "/whatsapp-panel/dashboard";
  const [iframeKey, setIframeKey] = React.useState(0);
  const [showEmbed, setShowEmbed] = React.useState(false);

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
    <div className="max-w-[1600px] mx-auto p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <MessageCircle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              WhatsApp Panel
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              WhatsApp Business API Inbox, Broadcasts, Contacts &amp; Automations
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {isSuperAdmin ? "Super Admin Access" : "Permitted Admin Access"}
          </span>

          <button
            type="button"
            onClick={() => {
              setShowEmbed(true);
              setIframeKey((k) => k + 1);
            }}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {showEmbed ? "Reload Panel" : "Load Embedded Panel"}
          </button>

          <a
            href={panelUrl}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm inline-flex items-center gap-1.5 transition-colors"
          >
            Open in New Tab <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Info / Embed Area */}
      {!showEmbed ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Database className="w-4 h-4 text-blue-600" />
              Module Status &amp; Architecture
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              The <strong>WhatsApp Panel</strong> module is now registered in
              CRM2&apos;s permission system. Only <strong>Super Admin</strong>{" "}
              and <strong>Admin</strong> accounts explicitly granted the{" "}
              <code>WhatsApp Panel</code> permission can see or open this page.
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowEmbed(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors"
              >
                Launch Panel View
              </button>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4" />
              Supabase &amp; Standalone Service Notice
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              The pasted <code>wacrm</code> app connects to Supabase and runs as
              its own Next.js service. Configure a live Supabase project URL/keys
              and reverse-proxy <code>{panelUrl}</code> on the VPS so the
              embedded inbox loads seamlessly here.
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <iframe
            key={iframeKey}
            src={panelUrl}
            title="WhatsApp Panel"
            className="w-full h-[78vh] border-0"
            allow="microphone"
          />
        </div>
      )}
    </div>
  );
}
