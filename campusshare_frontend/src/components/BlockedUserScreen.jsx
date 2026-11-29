import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { 
  ShieldAlert, 
  Mail, 
  Copy, 
  Check, 
  LogOut, 
  ExternalLink,
  AlertTriangle,
  Building2,
  User,
  Clock
} from 'lucide-react';

const BlockedUserScreen = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  const adminEmail = 'ambuj20maurya@gmail.com';
  const blockReason = user?.blocked_reason?.trim() || 'Violation of campus community guidelines or peer lending safety policies.';

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(adminEmail);
    setCopied(true);
    showToast(`Administrator email (${adminEmail}) copied to clipboard.`, 'success', 'Email Copied');
    setTimeout(() => setCopied(false), 2500);
  };

  const mailtoSubject = encodeURIComponent(`Account Suspension Appeal - ${user?.name || 'Student'} (${user?.college_id || user?.email || ''})`);
  const mailtoBody = encodeURIComponent(
    `Hello Campus Administrator,\n\n` +
    `My account (${user?.email || ''}) has been suspended on RentAxe.\n\n` +
    `Stated Reason: ${blockReason}\n\n` +
    `I would like to clarify this situation and appeal this suspension. Please let me know the necessary steps to resolve this issue.\n\n` +
    `Student Details:\n` +
    `- Name: ${user?.name || ''}\n` +
    `- College ID: ${user?.college_id || 'N/A'}\n` +
    `- Campus: ${user?.campus_name || 'N/A'}\n\n` +
    `Thank you,\n` +
    `${user?.name || ''}`
  );
  const mailtoUrl = `mailto:${adminEmail}?subject=${mailtoSubject}&body=${mailtoBody}`;

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden text-slate-100">
      {/* Background ambient red glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-rose-600/15 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-10 right-10 w-80 h-80 bg-red-800/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* Main Suspension Card */}
      <div className="max-w-lg w-full bg-zinc-900/90 backdrop-blur-xl border-2 border-rose-500/40 rounded-3xl shadow-2xl shadow-rose-950/40 p-6 sm:p-8 relative z-10 animate-scale-in space-y-6">
        
        {/* Header with Icon */}
        <div className="text-center space-y-3">
          <div className="relative w-16 h-16 mx-auto">
            <div className="absolute inset-0 bg-rose-500/20 rounded-2xl animate-ping opacity-75"></div>
            <div className="relative w-16 h-16 bg-gradient-to-tr from-rose-600 to-red-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-rose-600/30">
              <ShieldAlert className="w-8 h-8" />
            </div>
          </div>

          <div>
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[11px] font-black uppercase tracking-wider mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse"></span>
              <span>Account Restricted</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Account Suspended by Admin
            </h2>
            <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
              Your access to RentAxe campus exchange features has been temporarily or permanently restricted.
            </p>
          </div>
        </div>

        {/* User Identity Chip */}
        <div className="p-3 bg-zinc-950/70 rounded-2xl border border-zinc-800 flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-300 font-bold shrink-0">
              <User className="w-4 h-4 text-zinc-400" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-white truncate">{user?.name || 'Student'}</p>
              <p className="text-[11px] text-zinc-400 truncate">{user?.email}</p>
            </div>
          </div>
          {user?.college_id && (
            <span className="text-[10px] font-mono font-bold bg-zinc-800/80 text-zinc-300 px-2 py-1 rounded-lg border border-zinc-700 shrink-0">
              {user.college_id}
            </span>
          )}
        </div>

        {/* Reason for Block Box */}
        <div className="p-4 bg-rose-950/30 border border-rose-500/40 rounded-2xl space-y-1.5">
          <div className="flex items-center space-x-1.5 text-rose-400 text-[11px] font-bold uppercase tracking-wider">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Reason for Suspension</span>
          </div>
          <p className="text-xs sm:text-sm text-rose-200 font-semibold italic bg-rose-950/50 p-3 rounded-xl border border-rose-900/50 leading-relaxed">
            "{blockReason}"
          </p>
        </div>

        {/* Resolution & Contact Admin Message */}
        <div className="space-y-3">
          <p className="text-xs text-zinc-300 leading-relaxed text-center">
            If you believe this suspension is a misunderstanding, has been resolved, or wish to appeal this decision, you can get in touch with the administrator:
          </p>

          {/* Admin Email Box */}
          <div className="p-3.5 bg-gradient-to-r from-zinc-950 to-zinc-900 rounded-2xl border border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center space-x-2.5 min-w-0 w-full sm:w-auto">
              <div className="w-8 h-8 rounded-xl bg-rose-600/20 text-rose-400 border border-rose-500/30 flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] text-zinc-400 uppercase tracking-wider block font-semibold">Campus Administrator Email</span>
                <span className="text-xs sm:text-sm font-mono font-bold text-white truncate block">
                  {adminEmail}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyEmail}
              className="w-full sm:w-auto px-3 py-1.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-200 hover:text-white rounded-xl text-xs font-bold border border-zinc-700 transition flex items-center justify-center space-x-1.5 shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {/* Primary Action Button: Open Email */}
          <a
            href={mailtoUrl}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-rose-600 via-rose-700 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-xl font-bold text-xs sm:text-sm shadow-lg shadow-rose-600/30 transition flex items-center justify-center space-x-2 cursor-pointer btn-tactile text-center"
          >
            <Mail className="w-4 h-4" />
            <span>Open Email to Contact Admin ({adminEmail})</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
          </a>
        </div>

        {/* Footer / Logout */}
        <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between">
          <span className="text-[10px] text-zinc-500">
            RentAxe Campus Security & Moderation
          </span>
          <button
            type="button"
            onClick={logout}
            className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-rose-400" />
            <span>Sign Out</span>
          </button>
        </div>

      </div>
    </div>
  );
};

export default BlockedUserScreen;
