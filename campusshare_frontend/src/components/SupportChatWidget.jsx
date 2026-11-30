import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { supportApi } from '../api/client';
import { 
  MessageSquare, 
  X, 
  Send, 
  ShieldCheck, 
  Sparkles, 
  HelpCircle, 
  AlertTriangle, 
  CreditCard, 
  UserCheck, 
  ChevronRight, 
  ArrowLeft, 
  Mail, 
  Copy, 
  Check, 
  ExternalLink,
  Plus,
  RefreshCw,
  Clock,
  CheckCircle2,
  Lock,
  Headphones
} from 'lucide-react';

const FAQ_ITEMS = [
  {
    q: "How does 100% Refundable Escrow work?",
    category: "PAYMENT_ESCROW",
    a: "When booking gear, your security deposit is locked in automated bank escrow. Once you return the item in good condition, the deposit is instantly credited back to your campus wallet."
  },
  {
    q: "Why is my College ID under review?",
    category: "ID_VERIFICATION",
    a: "Our campus administration team reviews uploaded student IDs to prevent equipment theft. Reviews are typically completed within 15–30 minutes."
  },
  {
    q: "How do I scan the QR Handover Pass?",
    category: "GENERAL_QUERY",
    a: "The borrower presents their Dynamic QR Pass on their phone screen. The owner taps 'Scan QR or Enter OTP' on their Rentals tab to scan or enter the 6-digit handover code."
  },
  {
    q: "How do I withdraw B-Money to my bank?",
    category: "PAYMENT_ESCROW",
    a: "Open your B-Money Portal from the top navbar or wallet pill, select 'Withdraw', enter your UPI VPA or Bank Account/IFSC, and funds disburse instantly via IMPS."
  }
];

const CATEGORIES = [
  { id: 'TECHNICAL_ISSUE', label: 'Technical Bug / App Error', icon: AlertTriangle, color: 'text-rose-500' },
  { id: 'PAYMENT_ESCROW', label: 'Escrow & Wallet Top-Up', icon: CreditCard, color: 'text-emerald-500' },
  { id: 'ID_VERIFICATION', label: 'ID Verification Assistance', icon: UserCheck, color: 'text-indigo-500' },
  { id: 'RENTAL_DISPUTE', label: 'Rental Handover / Dispute', icon: HelpCircle, color: 'text-amber-500' },
  { id: 'GENERAL_QUERY', label: 'General Campus Question', icon: MessageSquare, color: 'text-cyan-500' },
];

const SupportChatWidget = () => {
  const { user } = useAuth();

  // Hide floating chat widget for administrators (admins manage tickets from Admin Support Desk)
  if (user?.role === 'ADMIN') {
    return null;
  }

  const { showToast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState('HOME'); // 'HOME' | 'NEW_TICKET' | 'THREAD' | 'FAQ_DETAIL'
  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [activeTicket, setActiveTicket] = useState(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [selectedFaq, setSelectedFaq] = useState(null);

  // New ticket state
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('TECHNICAL_ISSUE');
  const [priority, setPriority] = useState('NORMAL');
  const [message, setMessage] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [ticketError, setTicketError] = useState('');

  // Reply message state
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Email copy state
  const [copiedEmail, setCopiedEmail] = useState(false);
  const adminEmail = 'ambuj20maurya@gmail.com';

  const messagesEndRef = useRef(null);

  // Fetch student's tickets whenever widget opens
  useEffect(() => {
    if (isOpen && user) {
      loadTickets();
    }
  }, [isOpen, user]);

  // Listen to open support widget event from anywhere on page
  useEffect(() => {
    const handleOpenSupport = (e) => {
      setIsOpen(true);
      if (e.detail?.category) {
        setCategory(e.detail.category);
        setView('NEW_TICKET');
      }
    };
    window.addEventListener('rentaxe-open-support', handleOpenSupport);
    return () => window.removeEventListener('rentaxe-open-support', handleOpenSupport);
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (view === 'THREAD' && activeTicket) {
      scrollToBottom();
    }
  }, [view, activeTicket?.messages]);

  // Live polling for real-time support chat replies without page refresh
  useEffect(() => {
    if (!isOpen || view !== 'THREAD' || !activeTicket?._id) return;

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
    }, 4000);

    return () => clearInterval(interval);
  }, [isOpen, view, activeTicket?._id]);

  const loadTickets = async () => {
    if (!user) return;
    try {
      setLoadingTickets(true);
      const res = await supportApi.getMyTickets();
      setTickets(res.data.tickets || []);
    } catch (err) {
      console.error('Failed to load support tickets:', err);
    } finally {
      setLoadingTickets(false);
    }
  };

  const handleOpenTicketThread = async (ticket) => {
    try {
      setLoadingThread(true);
      setActiveTicket(ticket);
      setView('THREAD');
      const res = await supportApi.getTicket(ticket._id);
      setActiveTicket(res.data.ticket);
      loadTickets(); // Refresh unread state
    } catch (err) {
      showToast('Failed to load conversation thread.', 'error', 'Error');
    } finally {
      setLoadingThread(false);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setTicketError('');

    if (!subject.trim()) {
      setTicketError('Please provide a subject summary.');
      return;
    }
    if (!message.trim()) {
      setTicketError('Please describe your issue or query.');
      return;
    }

    try {
      setSubmittingTicket(true);
      const payload = {
        subject: subject.trim(),
        category,
        priority,
        message: message.trim(),
        guest_name: guestName.trim(),
        guest_email: guestEmail.trim().toLowerCase(),
      };

      const res = await supportApi.createTicket(payload);
      showToast(`Support ticket #${res.data.ticket.ticket_number} created!`, 'success', 'Ticket Dispatched');
      
      // Reset form
      setSubject('');
      setMessage('');
      
      if (user) {
        await loadTickets();
        handleOpenTicketThread(res.data.ticket);
      } else {
        showToast('Our campus team will email you back shortly.', 'info', 'Inquiry Received');
        setView('HOME');
      }
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Failed to submit support ticket. Please try again.';
      setTicketError(errMsg);
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || sendingReply || !activeTicket) return;

    try {
      setSendingReply(true);
      const res = await supportApi.sendMessage(activeTicket._id, {
        message: replyText.trim(),
      });
      setActiveTicket(res.data.ticket);
      setReplyText('');
      loadTickets();
    } catch (err) {
      showToast('Failed to send message. Please try again.', 'error', 'Send Failed');
    } finally {
      setSendingReply(false);
    }
  };

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(adminEmail);
    setCopiedEmail(true);
    showToast(`Support email (${adminEmail}) copied!`, 'success', 'Email Copied');
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  const unreadCount = tickets.filter(t => t.unread_by_student).length;

  return (
    <>
      {/* ============================================================== */}
      {/* FLOATING ACTION PILL (BOTTOM-RIGHT CORNER)                     */}
      {/* ============================================================== */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40 px-3.5 py-2.5 rounded-full bg-gradient-to-r from-zinc-950 via-zinc-900 to-slate-950 hover:from-zinc-900 hover:to-zinc-850 dark:from-zinc-900 dark:via-zinc-900 dark:to-zinc-950 text-white shadow-2xl shadow-emerald-950/30 border border-zinc-700/80 dark:border-white/[0.14] flex items-center space-x-2 transition-all duration-300 hover:scale-105 active:scale-95 group cursor-pointer"
          title="RentAxe Support Desk (Queries & Technical Help)"
          aria-label="Open support chat"
        >
          {/* Animated Ambient Beacon */}
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </span>

          <Headphones className="w-4 h-4 text-emerald-400 group-hover:rotate-12 transition-transform duration-300" />
          <span className="text-xs font-bold text-zinc-100 hidden sm:inline">
            RentAxe Support
          </span>

          {unreadCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black animate-pulse shadow-xs">
              {unreadCount}
            </span>
          )}
        </button>
      )}

      {/* ============================================================== */}
      {/* EXPANDABLE SUPPORT DESK WINDOW                                 */}
      {/* ============================================================== */}
      {isOpen && (
        <div className="fixed bottom-16 sm:bottom-6 right-2 sm:right-6 z-50 w-[calc(100vw-1rem)] sm:w-[410px] h-[550px] max-h-[88vh] bg-white dark:bg-zinc-950 rounded-3xl shadow-2xl border border-slate-200/90 dark:border-zinc-800 flex flex-col overflow-hidden animate-scale-in text-zinc-900 dark:text-zinc-100">
          
          {/* Top Header */}
          <div className="p-4 bg-gradient-to-r from-slate-950 via-zinc-900 to-indigo-950 text-white flex items-center justify-between shrink-0 border-b border-indigo-900/40">
            <div className="flex items-center space-x-2.5 min-w-0">
              {view !== 'HOME' ? (
                <button
                  type="button"
                  onClick={() => {
                    setView('HOME');
                    setTicketError('');
                  }}
                  className="p-1 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer text-white"
                  title="Back to support home"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : (
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold">
                  <Headphones className="w-4 h-4" />
                </div>
              )}
              
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <h3 className="font-extrabold text-sm tracking-tight text-white truncate">
                    {view === 'NEW_TICKET' ? 'New Support Ticket' : view === 'THREAD' ? `#${activeTicket?.ticket_number}` : view === 'FAQ_DETAIL' ? 'Instant FAQ Answer' : 'RentAxe Support Desk'}
                  </h3>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
                </div>
                <p className="text-[10px] text-zinc-300 truncate">
                  {view === 'THREAD' ? activeTicket?.subject : 'Campus Technical Help & Escrow Resolution'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1.5 text-zinc-400 hover:text-white rounded-full hover:bg-white/10 transition cursor-pointer"
              title="Close support widget"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* ============================================================ */}
          {/* VIEW 1: SUPPORT HOME & FAQS                                  */}
          {/* ============================================================ */}
          {view === 'HOME' && (
            <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-4">
              
              {/* Primary CTA: Ask a Question or Report Bug */}
              <div className="p-3.5 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border border-emerald-200/80 dark:border-emerald-800/60 rounded-2xl flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black text-emerald-950 dark:text-emerald-200">Have a Query or Technical Issue?</h4>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">Direct 2-way chat with campus support</p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('NEW_TICKET')}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1 cursor-pointer shadow-xs shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Query</span>
                </button>
              </div>

              {/* Active Conversations / Ticket History */}
              {user && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                      Your Support Conversations
                    </span>
                    <button
                      type="button"
                      onClick={loadTickets}
                      className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold flex items-center space-x-1 cursor-pointer hover:underline"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingTickets ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {loadingTickets ? (
                    <div className="p-4 text-center text-xs text-zinc-400">Loading your tickets...</div>
                  ) : tickets.length > 0 ? (
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                      {tickets.map((t) => (
                        <div
                          key={t._id}
                          onClick={() => handleOpenTicketThread(t)}
                          className={`p-3 rounded-2xl border text-xs cursor-pointer transition flex items-center justify-between ${
                            t.unread_by_student
                              ? 'bg-indigo-50/80 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-800 text-indigo-950 dark:text-indigo-200 shadow-xs'
                              : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-indigo-300'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center space-x-1.5">
                              <span className="font-mono font-bold text-[10px] text-zinc-500 dark:text-zinc-400">
                                #{t.ticket_number}
                              </span>
                              {t.unread_by_student && (
                                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                              )}
                              <span className={`text-[9px] font-black px-1.5 py-0.2 rounded-md ${
                                t.status === 'RESOLVED'
                                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                                  : t.status === 'IN_PROGRESS'
                                  ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                                  : 'bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300'
                              }`}>
                                {t.status}
                              </span>
                            </div>
                            <p className="font-bold text-zinc-900 dark:text-zinc-100 truncate mt-0.5">{t.subject}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 text-center rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-400 text-xs">
                      No tickets open yet. Need help? Tap "+ New Query" above!
                    </div>
                  )}
                </div>
              )}

              {/* Instant FAQs */}
              <div>
                <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block mb-2">
                  Frequently Asked Campus Questions
                </span>
                <div className="space-y-1.5">
                  {FAQ_ITEMS.map((faq, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setSelectedFaq(faq);
                        setView('FAQ_DETAIL');
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 hover:bg-indigo-50/60 dark:hover:bg-zinc-850 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center justify-between transition cursor-pointer"
                    >
                      <span className="truncate pr-2">{faq.q}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Fallback Direct Contact Box */}
              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                  <div className="min-w-0 pr-2">
                    <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block font-bold">Escalate Directly to Admin</span>
                    <span className="font-bold text-zinc-900 dark:text-zinc-100 truncate block text-[11px]">{adminEmail}</span>
                  </div>
                  <div className="flex items-center space-x-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="p-1.5 rounded-lg bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:text-emerald-500 cursor-pointer shadow-2xs"
                      title="Copy email"
                    >
                      {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <a
                      href={`mailto:${adminEmail}?subject=RentAxe Support Inquiry`}
                      className="p-1.5 rounded-lg bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:text-indigo-500 cursor-pointer shadow-2xs"
                      title="Compose email"
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* ============================================================ */}
          {/* VIEW 2: NEW TICKET FORM                                      */}
          {/* ============================================================ */}
          {view === 'NEW_TICKET' && (
            <form onSubmit={handleCreateTicket} className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-3.5">
              
              {ticketError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{ticketError}</span>
                </div>
              )}

              {/* Category Picker */}
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                  Query Category
                </label>
                <div className="space-y-1">
                  {CATEGORIES.map((c) => {
                    const Icon = c.icon;
                    const isSelected = category === c.id;
                    return (
                      <div
                        key={c.id}
                        onClick={() => setCategory(c.id)}
                        className={`p-2 rounded-xl border text-xs font-semibold cursor-pointer transition flex items-center space-x-2 ${
                          isSelected
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 text-indigo-950 dark:text-indigo-200'
                            : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-850'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${c.color} shrink-0`} />
                        <span className="truncate">{c.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Guest Information (If not signed in) */}
              {!user && (
                <div className="space-y-2 pt-1 border-t border-zinc-100 dark:border-zinc-800">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1">Your Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Rahul Sharma"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1">College Email Address *</label>
                    <input
                      type="email"
                      placeholder="student@college.edu"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}

              {/* Subject */}
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                  Subject Summary *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Escrow deposit not refunded / QR scan issue"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              {/* Message Details */}
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                  Describe Your Issue or Query *
                </label>
                <textarea
                  rows="3"
                  placeholder="Explain what happened or what help you need..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => setView('HOME')}
                  className="flex-1 py-2.5 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 rounded-xl text-xs font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingTicket}
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submittingTicket ? 'Submitting...' : 'Send Inquiry'}</span>
                </button>
              </div>

            </form>
          )}

          {/* ============================================================ */}
          {/* VIEW 3: LIVE TICKET CONVERSATION THREAD                      */}
          {/* ============================================================ */}
          {view === 'THREAD' && (
            <div className="flex-1 flex flex-col min-h-0">
              
              {/* Ticket Status Bar */}
              <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-[11px] shrink-0">
                <span className="text-zinc-500 font-medium">Status:</span>
                <span className={`font-black px-2 py-0.5 rounded-full ${
                  activeTicket?.status === 'RESOLVED'
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                    : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                }`}>
                  {activeTicket?.status}
                </span>
              </div>

              {/* Messages Container */}
              <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-3">
                {loadingThread ? (
                  <div className="py-12 text-center text-xs text-zinc-400">Loading conversation...</div>
                ) : (
                  activeTicket?.messages?.map((msg, idx) => {
                    const isAdmin = msg.sender_role === 'ADMIN';

                    return (
                      <div
                        key={idx}
                        className={`flex flex-col ${isAdmin ? 'items-start' : 'items-end'}`}
                      >
                        <div className="flex items-center space-x-1 text-[10px] text-zinc-400 mb-0.5 px-1">
                          {isAdmin && <ShieldCheck className="w-3 h-3 text-emerald-500" />}
                          <span className="font-bold">{isAdmin ? 'RentAxe Support' : 'You'}</span>
                          <span>•</span>
                          <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        
                        <div
                          className={`max-w-[85%] p-3 rounded-2xl text-xs leading-relaxed ${
                            isAdmin
                              ? 'bg-zinc-100 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 rounded-tl-xs border border-zinc-200/80 dark:border-zinc-750'
                              : 'bg-indigo-600 text-white rounded-tr-xs shadow-xs'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input Form */}
              <form onSubmit={handleSendReply} className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center space-x-2 shrink-0">
                <input
                  type="text"
                  placeholder="Type your message to support..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="flex-1 px-3.5 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-750 rounded-xl text-xs focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  className="p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition cursor-pointer disabled:opacity-40 shadow-xs shrink-0"
                  title="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

            </div>
          )}

          {/* ============================================================ */}
          {/* VIEW 4: FAQ DETAIL                                           */}
          {/* ============================================================ */}
          {view === 'FAQ_DETAIL' && selectedFaq && (
            <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-4">
              <div className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                <HelpCircle className="w-5 h-5" />
              </div>

              <div>
                <h4 className="font-extrabold text-sm text-zinc-900 dark:text-zinc-100">{selectedFaq.q}</h4>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed mt-2.5 bg-zinc-50 dark:bg-zinc-900 p-3.5 rounded-2xl border border-zinc-200 dark:border-zinc-800">
                  {selectedFaq.a}
                </p>
              </div>

              <div className="pt-2">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-2">Still need help with this?</p>
                <button
                  type="button"
                  onClick={() => {
                    setCategory(selectedFaq.category);
                    setSubject(selectedFaq.q);
                    setView('NEW_TICKET');
                  }}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer shadow-xs"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Start Conversation with Support Staff</span>
                </button>
              </div>
            </div>
          )}

        </div>
      )}
    </>
  );
};

export default SupportChatWidget;
