import React, { useState, useEffect, useRef } from 'react';
import { supportApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { 
  Headphones, 
  Search, 
  Filter, 
  RefreshCw, 
  MessageSquare, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  CreditCard, 
  UserCheck, 
  Send, 
  X, 
  Mail, 
  Building, 
  ShieldCheck, 
  Check, 
  ExternalLink,
  ChevronRight,
  Sparkles,
  Inbox
} from 'lucide-react';

const CATEGORY_MAP = {
  TECHNICAL_ISSUE: { label: 'Technical Bug / App Error', color: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400 border-rose-200 dark:border-rose-800' },
  PAYMENT_ESCROW: { label: 'Escrow & Wallet Top-Up', color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' },
  ID_VERIFICATION: { label: 'ID Verification Assistance', color: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800' },
  RENTAL_DISPUTE: { label: 'Rental Handover / Dispute', color: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400 border-amber-200 dark:border-amber-800' },
  GENERAL_QUERY: { label: 'General Campus Question', color: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-400 border-cyan-200 dark:border-cyan-800' },
};

const CANNED_RESPONSES = [
  "Hello! We have reviewed your issue and our campus administration team is on it.",
  "Your B-Money escrow balance transaction has been audited and verified successfully.",
  "Your student ID card verification has been approved! You now have Tier-2 verified rental privileges.",
  "Please re-upload a clear, well-lit photo of your physical campus ID card so we can approve your account.",
  "This equipment handover issue has been logged. Both parties have been notified via campus SMS/Email.",
  "The issue has been resolved. Please refresh your page or re-login to see your updated status."
];

const AdminSupportDeskPanel = () => {
  const { showToast } = useToast();

  const [tickets, setTickets] = useState([]);
  const [counts, setCounts] = useState({
    open: 0,
    in_progress: 0,
    resolved: 0,
    unread: 0,
    all: 0
  });
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Active Inspection Modal
  const [activeTicket, setActiveTicket] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const messagesEndRef = useRef(null);

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (categoryFilter !== 'ALL') params.category = categoryFilter;

      const res = await supportApi.adminGetTickets(params);
      setTickets(res.data.tickets || []);
      if (res.data.counts) {
        setCounts(res.data.counts);
      }
    } catch (err) {
      console.error("Failed to load admin support tickets:", err);
      showToast("Failed to fetch campus support tickets.", "error", "Help Desk Error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [statusFilter, categoryFilter]);

  // Live polling for active ticket conversation
  useEffect(() => {
    if (!activeTicket?._id) return;
    const interval = setInterval(async () => {
      try {
        const res = await supportApi.getTicket(activeTicket._id);
        if (res.data?.ticket) {
          setActiveTicket((prev) => {
            if (!prev) return res.data.ticket;
            const prevCount = prev.messages?.length || 0;
            const newCount = res.data.ticket.messages?.length || 0;
            return prevCount !== newCount ? res.data.ticket : prev;
          });
        }
      } catch (e) {}
    }, 5000);
    return () => clearInterval(interval);
  }, [activeTicket?._id]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchTickets();
  };

  const handleOpenTicket = async (ticket) => {
    try {
      setActiveTicket(ticket);
      // Fetch full fresh conversation thread and mark as read
      const res = await supportApi.getTicket(ticket._id);
      setActiveTicket(res.data.ticket);
      // Update local unread badge in list
      setTickets(prev => prev.map(t => t._id === ticket._id ? { ...t, unread_by_admin: false } : t));
    } catch (err) {
      console.error("Failed to open ticket detail:", err);
    }
  };

  const handleSendReply = async () => {
    if (!replyText.trim() || !activeTicket) return;
    try {
      setSendingReply(true);
      const res = await supportApi.sendMessage(activeTicket._id, {
        message: replyText.trim()
      });
      setActiveTicket(res.data.ticket);
      setReplyText('');
      showToast("Official admin response sent to student.", "success", "Reply Posted");
      fetchTickets();
    } catch (err) {
      console.error("Failed to send admin reply:", err);
      showToast("Failed to send reply to student.", "error", "Error");
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!activeTicket) return;
    try {
      setUpdatingStatus(true);
      const res = await supportApi.adminUpdateStatus(activeTicket._id, {
        status: newStatus,
        resolution_note: `Status updated to ${newStatus} by Administrator.`
      });
      setActiveTicket(res.data.ticket);
      showToast(`Ticket status updated to ${newStatus}.`, "success", "Status Updated");
      fetchTickets();
    } catch (err) {
      console.error("Failed to update ticket status:", err);
      showToast("Failed to update ticket status.", "error", "Error");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (activeTicket) {
      scrollToBottom();
    }
  }, [activeTicket?.messages]);

  return (
    <div className="space-y-6">
      
      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        
        {/* All Tickets */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-slate-200 dark:border-zinc-800 shadow-xs flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
            <Inbox className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">Total Tickets</p>
            <p className="text-xl font-black text-slate-900 dark:text-zinc-100">{counts.all}</p>
          </div>
        </div>

        {/* Unread Action Required */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-rose-200 dark:border-rose-900/60 bg-rose-50/20 dark:bg-rose-950/20 shadow-xs flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">Needs Attention</p>
            <p className="text-xl font-black text-rose-900 dark:text-rose-100">{counts.unread}</p>
          </div>
        </div>

        {/* Open Inquiries */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-amber-200 dark:border-amber-900/60 bg-amber-50/20 dark:bg-amber-950/20 shadow-xs flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">Open Tickets</p>
            <p className="text-xl font-black text-amber-900 dark:text-amber-100">{counts.open}</p>
          </div>
        </div>

        {/* In Progress */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/20 dark:bg-indigo-950/20 shadow-xs flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-indigo-800 dark:text-indigo-300">In Progress</p>
            <p className="text-xl font-black text-indigo-900 dark:text-indigo-100">{counts.in_progress}</p>
          </div>
        </div>

        {/* Resolved */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-xs flex items-center space-x-3 col-span-2 lg:col-span-1">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">Resolved</p>
            <p className="text-xl font-black text-emerald-900 dark:text-emerald-100">{counts.resolved}</p>
          </div>
        </div>

      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 justify-between items-center">
          
          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} className="relative w-full lg:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ticket #, student name, email..."
              className="w-full pl-9 pr-20 py-2.5 bg-slate-50 dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 rounded-xl text-xs text-slate-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 transition"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
            >
              Search
            </button>
          </form>

          {/* Select Filters & Refresh */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            
            {/* Status Filter */}
            <div className="flex items-center space-x-1.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 px-3 py-1.5 rounded-xl text-xs">
              <span className="text-slate-500 dark:text-zinc-400 font-semibold">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-transparent font-bold text-slate-800 dark:text-zinc-200 focus:outline-hidden cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="OPEN">Open Inquiries ⏳</option>
                <option value="IN_PROGRESS">In Progress 🛠️</option>
                <option value="RESOLVED">Resolved ✓</option>
              </select>
            </div>

            {/* Category Filter */}
            <div className="flex items-center space-x-1.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 px-3 py-1.5 rounded-xl text-xs">
              <span className="text-slate-500 dark:text-zinc-400 font-semibold">Category:</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-transparent font-bold text-slate-800 dark:text-zinc-200 focus:outline-hidden cursor-pointer"
              >
                <option value="ALL">All Categories</option>
                <option value="TECHNICAL_ISSUE">Technical Bugs</option>
                <option value="PAYMENT_ESCROW">Escrow & Wallet</option>
                <option value="ID_VERIFICATION">ID Verification</option>
                <option value="RENTAL_DISPUTE">Rental Disputes</option>
                <option value="GENERAL_QUERY">General Questions</option>
              </select>
            </div>

            {/* Refresh */}
            <button
              type="button"
              onClick={fetchTickets}
              disabled={loading}
              className="p-2 border border-slate-200 dark:border-zinc-700 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 transition cursor-pointer"
              title="Refresh Tickets"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

          </div>

        </div>
      </div>

      {/* Ticket List Table / Cards */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs overflow-hidden">
        
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 mx-auto mb-2 animate-spin text-indigo-500" />
            <p className="text-xs font-semibold">Loading student support tickets...</p>
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Headphones className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-zinc-600" />
            <h4 className="text-sm font-bold text-slate-700 dark:text-zinc-300 mb-1">No Support Tickets Found</h4>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              There are no campus tickets matching the selected filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-zinc-850 border-b border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 uppercase font-black tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Ticket</th>
                  <th className="py-3 px-4">Student & Campus</th>
                  <th className="py-3 px-4">Subject & Preview</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Last Activity</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {tickets.map((t) => {
                  const catInfo = CATEGORY_MAP[t.category] || { label: t.category, color: 'bg-zinc-100 text-zinc-700 border-zinc-200' };
                  const isUnread = t.unread_by_admin;
                  const latestMsg = t.messages && t.messages.length > 0 ? t.messages[t.messages.length - 1] : null;

                  return (
                    <tr 
                      key={t._id} 
                      className={`hover:bg-slate-50 dark:hover:bg-zinc-850/50 transition cursor-pointer ${
                        isUnread ? 'bg-amber-50/40 dark:bg-amber-950/20 font-semibold' : ''
                      }`}
                      onClick={() => handleOpenTicket(t)}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          {isUnread && (
                            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
                          )}
                          <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">
                            #{t.ticket_number}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div>
                          <p className="font-bold text-slate-900 dark:text-zinc-100">{t.user_name || 'Student'}</p>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">{t.user_email}</p>
                          {t.campus_name && (
                            <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium truncate max-w-[180px]">
                              {t.campus_name}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 max-w-xs">
                        <p className="font-bold text-slate-900 dark:text-zinc-100 truncate">{t.subject}</p>
                        {latestMsg && (
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                            <span className="font-medium text-slate-600 dark:text-zinc-300">
                              {latestMsg.sender_role === 'ADMIN' ? 'Admin: ' : 'Student: '}
                            </span>
                            {latestMsg.content}
                          </p>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${catInfo.color}`}>
                          {catInfo.label}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          t.status === 'RESOLVED'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : t.status === 'IN_PROGRESS'
                            ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}>
                          {t.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-400">
                        {t.updated_at ? new Date(t.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent'}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenTicket(t);
                          }}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer inline-flex items-center space-x-1"
                        >
                          <span>Inspect</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

      </div>

      {/* Ticket Details & Live 2-Way Reply Modal */}
      {activeTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
            
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between bg-slate-50/50 dark:bg-zinc-850/50">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black">
                  <Headphones className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-base font-black text-slate-900 dark:text-zinc-100">
                      Ticket #{activeTicket.ticket_number}
                    </h3>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      activeTicket.status === 'RESOLVED'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : activeTicket.status === 'IN_PROGRESS'
                        ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}>
                      {activeTicket.status}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                    {activeTicket.subject}
                  </p>
                </div>
              </div>

              {/* Status Update Quick Dropdown & Close */}
              <div className="flex items-center space-x-2">
                <div className="flex items-center space-x-1">
                  {activeTicket.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => handleUpdateStatus('RESOLVED')}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Mark Resolved</span>
                    </button>
                  )}
                  {activeTicket.status === 'RESOLVED' && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => handleUpdateStatus('IN_PROGRESS')}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      Re-open Ticket
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTicket(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Student Info Bar */}
            <div className="px-5 py-3 bg-indigo-50/50 dark:bg-indigo-950/30 border-b border-indigo-100 dark:border-indigo-900/40 flex flex-wrap items-center justify-between text-xs gap-2">
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-indigo-500" />
                  <span className="font-bold text-slate-800 dark:text-zinc-200">{activeTicket.user_name}</span>
                </div>
                <div className="flex items-center space-x-1.5 text-slate-500 dark:text-zinc-400">
                  <Mail className="w-3.5 h-3.5" />
                  <span className="font-mono">{activeTicket.user_email}</span>
                </div>
              </div>
              {activeTicket.campus_name && (
                <div className="flex items-center space-x-1 text-slate-600 dark:text-zinc-400 font-medium">
                  <Building className="w-3.5 h-3.5 text-slate-400" />
                  <span>{activeTicket.campus_name}</span>
                </div>
              )}
            </div>

            {/* Message Thread History */}
            <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 bg-slate-50/30 dark:bg-black/20">
              {activeTicket.messages?.map((msg, idx) => {
                const isAdmin = msg.sender_role === 'ADMIN';
                return (
                  <div
                    key={idx}
                    className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center space-x-2 mb-1 px-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">
                        {isAdmin ? 'Campus Administration' : (activeTicket.user_name || 'Student')}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>

                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs shadow-xs leading-relaxed ${
                        isAdmin
                          ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-tr-xs'
                          : 'bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 rounded-tl-xs'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Canned Responses Chips */}
            <div className="p-3 bg-white dark:bg-zinc-900 border-t border-slate-200 dark:border-zinc-800 overflow-x-auto flex items-center space-x-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase shrink-0 flex items-center space-x-1">
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>Quick Admin Replies:</span>
              </span>
              {CANNED_RESPONSES.map((resp, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setReplyText(resp)}
                  className="px-2.5 py-1 bg-slate-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg text-[11px] text-slate-700 dark:text-zinc-300 font-medium whitespace-nowrap transition cursor-pointer shrink-0 border border-slate-200 dark:border-zinc-700"
                >
                  {resp.slice(0, 36)}...
                </button>
              ))}
            </div>

            {/* Admin Reply Composer */}
            <div className="p-4 bg-white dark:bg-zinc-900 border-t border-slate-200 dark:border-zinc-800">
              <div className="flex items-end space-x-2">
                <textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Type official administration response to student..."
                  rows={2}
                  className="flex-1 p-3 bg-slate-50 dark:bg-zinc-850 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs text-slate-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 resize-none transition"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendReply();
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={sendingReply || !replyText.trim()}
                  onClick={handleSendReply}
                  className="px-4 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>{sendingReply ? 'Sending...' : 'Reply'}</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default AdminSupportDeskPanel;
