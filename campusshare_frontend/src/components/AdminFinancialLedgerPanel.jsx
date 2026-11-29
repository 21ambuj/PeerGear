import React, { useState, useEffect } from 'react';
import { financeApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { 
  CreditCard, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Search, 
  Filter, 
  RefreshCw, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Building2, 
  Smartphone, 
  Copy, 
  Check, 
  ExternalLink, 
  X, 
  User, 
  ShieldCheck, 
  Lock, 
  Sparkles,
  TrendingUp,
  DollarSign,
  AlertCircle,
  Eye,
  Send,
  Building
} from 'lucide-react';

const AdminFinancialLedgerPanel = () => {
  const { showToast } = useToast();

  const [activeSubTab, setActiveSubTab] = useState('WITHDRAWALS'); // 'WITHDRAWALS' | 'REAL_TRANSACTIONS'

  // Withdrawals State
  const [withdrawals, setWithdrawals] = useState([]);
  const [withdrawalCounts, setWithdrawalCounts] = useState({
    pending: 0,
    disbursed: 0,
    rejected: 0,
    all: 0,
    pending_amount: 0
  });
  const [loadingWithdrawals, setLoadingWithdrawals] = useState(true);
  const [withdrawalStatusFilter, setWithdrawalStatusFilter] = useState('ALL');
  const [withdrawalSearch, setWithdrawalSearch] = useState('');

  // Real Transactions State
  const [realTransactions, setRealTransactions] = useState([]);
  const [realMetrics, setRealMetrics] = useState({
    total_real_inflow: 0,
    today_real_inflow: 0,
    total_real_transactions: 0,
    gateway_status: 'ONLINE',
    gateway_provider: 'Razorpay Standard Checkout'
  });
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [transactionSearch, setTransactionSearch] = useState('');

  // Modal States
  const [selectedWithdrawalForDisburse, setSelectedWithdrawalForDisburse] = useState(null);
  const [bankUtrNumber, setBankUtrNumber] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [submittingDisburse, setSubmittingDisburse] = useState(false);

  const [selectedWithdrawalForReject, setSelectedWithdrawalForReject] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('Bank account number or IFSC code could not be validated');
  const [customRejectionReason, setCustomRejectionReason] = useState('');
  const [submittingReject, setSubmittingReject] = useState(false);

  const [inspectStudentProfile, setInspectStudentProfile] = useState(null);

  // Copy helper
  const [copiedKey, setCopiedKey] = useState('');

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  // Fetch Withdrawals
  const fetchWithdrawals = async () => {
    try {
      setLoadingWithdrawals(true);
      const params = {};
      if (withdrawalStatusFilter !== 'ALL') params.status = withdrawalStatusFilter;
      if (withdrawalSearch.trim()) params.search = withdrawalSearch.trim();

      const res = await financeApi.getWithdrawals(params);
      setWithdrawals(res.data.withdrawals || []);
      if (res.data.counts) {
        setWithdrawalCounts(res.data.counts);
      }
    } catch (err) {
      console.error('Failed to load withdrawals queue:', err);
      showToast('Failed to fetch withdrawal queue.', 'error', 'Error');
    } finally {
      setLoadingWithdrawals(false);
    }
  };

  // Fetch Real Razorpay Transactions
  const fetchRealTransactions = async () => {
    try {
      setLoadingTransactions(true);
      const params = {};
      if (transactionSearch.trim()) params.search = transactionSearch.trim();

      const res = await financeApi.getRealTransactions(params);
      setRealTransactions(res.data.transactions || []);
      if (res.data.metrics) {
        setRealMetrics(res.data.metrics);
      }
    } catch (err) {
      console.error('Failed to load real transactions:', err);
      showToast('Failed to fetch gateway transactions.', 'error', 'Error');
    } finally {
      setLoadingTransactions(false);
    }
  };

  useEffect(() => {
    fetchWithdrawals();
  }, [withdrawalStatusFilter]);

  useEffect(() => {
    if (activeSubTab === 'REAL_TRANSACTIONS') {
      fetchRealTransactions();
    }
  }, [activeSubTab]);

  // Handle Manual Disburse Submit
  const handleExecuteDisburse = async (e) => {
    e.preventDefault();
    if (!bankUtrNumber.trim() || !selectedWithdrawalForDisburse) {
      showToast('Bank Reference / UTR Number is required to confirm disbursal.', 'warning', 'Missing UTR');
      return;
    }

    try {
      setSubmittingDisburse(true);
      await financeApi.disburseWithdrawal(selectedWithdrawalForDisburse._id, {
        bank_utr_number: bankUtrNumber.trim(),
        admin_notes: adminNotes.trim()
      });

      showToast(`Payout #${selectedWithdrawalForDisburse.request_id} successfully marked DISBURSED!`, 'success', 'Payout Disbursed');
      setSelectedWithdrawalForDisburse(null);
      setBankUtrNumber('');
      setAdminNotes('');
      fetchWithdrawals();
    } catch (err) {
      console.error('Disbursal error:', err);
      showToast(err.response?.data?.error || 'Failed to disburse payout.', 'error', 'Disbursal Error');
    } finally {
      setSubmittingDisburse(false);
    }
  };

  // Handle Rejection Submit
  const handleExecuteReject = async (e) => {
    e.preventDefault();
    if (!selectedWithdrawalForReject) return;

    const finalReason = rejectionReason === 'OTHER' 
      ? (customRejectionReason.trim() || 'Details could not be verified by bank')
      : rejectionReason;

    try {
      setSubmittingReject(true);
      await financeApi.rejectWithdrawal(selectedWithdrawalForReject._id, {
        rejection_reason: finalReason
      });

      showToast(`Withdrawal #${selectedWithdrawalForReject.request_id} rejected. Held funds refunded to student wallet.`, 'info', 'Withdrawal Rejected');
      setSelectedWithdrawalForReject(null);
      setRejectionReason('Bank account number or IFSC code could not be validated');
      setCustomRejectionReason('');
      fetchWithdrawals();
    } catch (err) {
      console.error('Rejection error:', err);
      showToast(err.response?.data?.error || 'Failed to reject withdrawal.', 'error', 'Error');
    } finally {
      setSubmittingReject(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-zinc-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveSubTab('WITHDRAWALS')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition cursor-pointer ${
            activeSubTab === 'WITHDRAWALS'
              ? 'bg-gradient-to-r from-amber-600 to-indigo-600 text-white shadow-md shadow-amber-600/20'
              : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Manual Payout Desk &amp; Withdrawals</span>
          {withdrawalCounts.pending > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black animate-pulse">
              {withdrawalCounts.pending} Pending
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('REAL_TRANSACTIONS')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition cursor-pointer ${
            activeSubTab === 'REAL_TRANSACTIONS'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/20'
              : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Verified Razorpay Transactions</span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-mono font-bold">
            Real Gateway
          </span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* SECTION 1: MANUAL WITHDRAWALS & PAYOUT DESK                               */}
      {/* ========================================================================= */}
      {activeSubTab === 'WITHDRAWALS' && (
        <div className="space-y-6">
          
          {/* KPI Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            
            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-amber-200 dark:border-amber-900/60 bg-amber-50/20 dark:bg-amber-950/20 shadow-xs flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 animate-spin" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">Pending Manual Payouts</p>
                <p className="text-xl font-black text-amber-900 dark:text-amber-100">{withdrawalCounts.pending}</p>
                <p className="text-[10px] text-amber-700 dark:text-amber-400 font-mono font-bold">
                  Total: ₹{withdrawalCounts.pending_amount.toFixed(2)}
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-xs flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">Disbursed to Bank</p>
                <p className="text-xl font-black text-emerald-900 dark:text-emerald-100">{withdrawalCounts.disbursed}</p>
                <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">Transfers Completed</p>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-rose-200 dark:border-rose-900/60 bg-rose-50/20 dark:bg-rose-950/20 shadow-xs flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-rose-800 dark:text-rose-300">Rejected &amp; Refunded</p>
                <p className="text-xl font-black text-rose-900 dark:text-rose-100">{withdrawalCounts.rejected}</p>
                <p className="text-[10px] text-rose-700 dark:text-rose-400 font-medium">Reverted to Wallet</p>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-slate-200 dark:border-zinc-800 shadow-xs flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-indigo-500" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">Total All-Time Requests</p>
                <p className="text-xl font-black text-slate-900 dark:text-zinc-100">{withdrawalCounts.all}</p>
                <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono">Audited Ledger</p>
              </div>
            </div>

          </div>

          {/* Filter & Search Bar */}
          <div className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs space-y-3">
            <div className="flex flex-col lg:flex-row gap-3 justify-between items-center">
              
              {/* Search Form */}
              <form 
                onSubmit={(e) => { e.preventDefault(); fetchWithdrawals(); }} 
                className="relative w-full lg:w-96"
              >
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={withdrawalSearch}
                  onChange={(e) => setWithdrawalSearch(e.target.value)}
                  placeholder="Search by Request #, Student, UPI VPA, UTR..."
                  className="w-full pl-9 pr-20 py-2.5 bg-slate-50 dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 rounded-xl text-xs text-slate-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500 transition"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1.5 px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  Search
                </button>
              </form>

              {/* Status Selector & Refresh */}
              <div className="flex items-center gap-2.5 w-full lg:w-auto">
                <div className="flex items-center space-x-1.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 px-3 py-1.5 rounded-xl text-xs">
                  <span className="text-slate-500 dark:text-zinc-400 font-semibold">Status:</span>
                  <select
                    value={withdrawalStatusFilter}
                    onChange={(e) => setWithdrawalStatusFilter(e.target.value)}
                    className="bg-transparent font-bold text-slate-800 dark:text-zinc-200 focus:outline-hidden cursor-pointer"
                  >
                    <option value="ALL">All Requests</option>
                    <option value="PENDING">Pending Payout ⏳</option>
                    <option value="DISBURSED">Disbursed ✓</option>
                    <option value="REJECTED">Rejected ✗</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={fetchWithdrawals}
                  disabled={loadingWithdrawals}
                  className="p-2 border border-slate-200 dark:border-zinc-700 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 transition cursor-pointer"
                  title="Refresh Queue"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingWithdrawals ? 'animate-spin' : ''}`} />
                </button>
              </div>

            </div>
          </div>

          {/* Withdrawals Table */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs overflow-hidden">
            {loadingWithdrawals ? (
              <div className="p-12 text-center text-slate-400">
                <RefreshCw className="w-8 h-8 mx-auto mb-2 animate-spin text-amber-500" />
                <p className="text-xs font-semibold">Loading student withdrawal queue...</p>
              </div>
            ) : withdrawals.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                <Clock className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-zinc-600" />
                <h4 className="text-sm font-bold text-slate-700 dark:text-zinc-300 mb-1">No Withdrawal Requests Found</h4>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  There are no student payout requests matching the selected filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-zinc-850 border-b border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 uppercase font-black tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Request #</th>
                      <th className="py-3 px-4">Student &amp; Trust</th>
                      <th className="py-3 px-4">Payout Destination</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Status &amp; UTR</th>
                      <th className="py-3 px-4">Date Submitted</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                    {withdrawals.map((w) => {
                      const isPending = w.status === 'PENDING';
                      const isDisbursed = w.status === 'DISBURSED';
                      const isRejected = w.status === 'REJECTED';

                      return (
                        <tr 
                          key={w._id} 
                          className={`hover:bg-slate-50 dark:hover:bg-zinc-850/50 transition ${
                            isPending ? 'bg-amber-50/30 dark:bg-amber-950/10' : ''
                          }`}
                        >
                          {/* Request # */}
                          <td className="py-3 px-4 whitespace-nowrap font-mono font-bold text-slate-900 dark:text-zinc-100">
                            #{w.request_id}
                          </td>

                          {/* Student Details */}
                          <td className="py-3 px-4">
                            <div>
                              <div className="flex items-center space-x-1.5">
                                <span className="font-bold text-slate-900 dark:text-zinc-100">{w.user_name}</span>
                                <button
                                  type="button"
                                  onClick={() => setInspectStudentProfile(w)}
                                  className="text-indigo-600 dark:text-indigo-400 hover:underline text-[10px] font-semibold cursor-pointer"
                                  title="View Student Profile"
                                >
                                  [Profile]
                                </button>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">{w.user_email}</p>
                              <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-medium truncate max-w-[170px]">
                                Roll: {w.college_id} • Score: {w.trust_score?.toFixed(1) || '5.0'}★
                              </p>
                            </div>
                          </td>

                          {/* Destination */}
                          <td className="py-3 px-4">
                            {w.payout_method === 'UPI' ? (
                              <div className="space-y-1">
                                <div className="inline-flex items-center space-x-1 text-purple-700 dark:text-purple-300 font-semibold bg-purple-50 dark:bg-purple-950/50 px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800">
                                  <Smartphone className="w-3 h-3" />
                                  <span className="font-mono text-[11px]">{w.destination_upi || w.destination_label}</span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(w.destination_upi || w.destination_label, `upi_${w._id}`)}
                                    className="text-slate-400 hover:text-purple-600 p-0.5 cursor-pointer"
                                    title="Copy UPI VPA"
                                  >
                                    {copiedKey === `upi_${w._id}` ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-1 text-slate-700 dark:text-zinc-300">
                                <div className="flex items-center space-x-1">
                                  <Building2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                  <span className="font-bold text-[11px]">{w.beneficiary_name}</span>
                                </div>
                                <div className="font-mono text-[11px] flex items-center space-x-1">
                                  <span>A/C: {w.bank_account}</span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(w.bank_account, `ac_${w._id}`)}
                                    className="text-slate-400 hover:text-emerald-600 p-0.5 cursor-pointer"
                                    title="Copy Bank Account"
                                  >
                                    {copiedKey === `ac_${w._id}` ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                  </button>
                                </div>
                                <div className="font-mono text-[10px] text-slate-500 dark:text-zinc-400 flex items-center space-x-1">
                                  <span>IFSC: {w.bank_ifsc}</span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(w.bank_ifsc, `ifsc_${w._id}`)}
                                    className="text-slate-400 hover:text-emerald-600 p-0.5 cursor-pointer"
                                    title="Copy IFSC Code"
                                  >
                                    {copiedKey === `ifsc_${w._id}` ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Amount */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                              ₹{Number(w.amount || 0).toFixed(2)}
                            </span>
                          </td>

                          {/* Status & UTR */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                              isDisbursed
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : isPending
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                            }`}>
                              {w.status}
                            </span>
                            {w.bank_utr_number && (
                              <p className="text-[10px] font-mono text-slate-600 dark:text-zinc-400 mt-1">
                                UTR: {w.bank_utr_number}
                              </p>
                            )}
                            {w.rejection_reason && (
                              <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-1 truncate max-w-[160px]" title={w.rejection_reason}>
                                Reason: {w.rejection_reason}
                              </p>
                            )}
                          </td>

                          {/* Date */}
                          <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-400">
                            {w.created_at ? new Date(w.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent'}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {isPending ? (
                              <div className="flex items-center justify-end space-x-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedWithdrawalForDisburse(w)}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center space-x-1"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Disburse</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedWithdrawalForReject(w)}
                                  className="px-2.5 py-1.5 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-bold transition border border-rose-200 dark:border-rose-800 cursor-pointer"
                                  title="Reject & Refund"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">
                                {isDisbursed ? `By ${w.disbursed_by || 'Admin'}` : 'Refunded'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 2: VERIFIED RAZORPAY PAYMENT GATEWAY TRANSACTIONS                 */}
      {/* ========================================================================= */}
      {activeSubTab === 'REAL_TRANSACTIONS' && (
        <div className="space-y-6">
          
          {/* Real Gateway Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            
            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-xs flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">Total Real Gateway Inflow</p>
                <p className="text-xl font-black text-emerald-900 dark:text-emerald-100">
                  ₹{realMetrics.total_real_inflow.toFixed(2)}
                </p>
                <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">Verified Razorpay Payments</p>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/20 dark:bg-indigo-950/20 shadow-xs flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-indigo-800 dark:text-indigo-300">Today's Real Collections</p>
                <p className="text-xl font-black text-indigo-900 dark:text-indigo-100">
                  ₹{realMetrics.today_real_inflow.toFixed(2)}
                </p>
                <p className="text-[10px] text-indigo-700 dark:text-indigo-400 font-medium">Midnight to Present</p>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-slate-200 dark:border-zinc-800 shadow-xs flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-indigo-500" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">Total Verified Payments</p>
                <p className="text-xl font-black text-slate-900 dark:text-zinc-100">
                  {realMetrics.total_real_transactions}
                </p>
                <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono">HMAC SHA256 Validated</p>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-purple-200 dark:border-purple-900/60 bg-purple-50/20 dark:bg-purple-950/20 shadow-xs flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-purple-800 dark:text-purple-300">Gateway Gateway Protocol</p>
                <p className="text-sm font-black text-purple-900 dark:text-purple-100">PCI-DSS Level 1</p>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center space-x-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                  <span>Webhook Verified</span>
                </span>
              </div>
            </div>

          </div>

          {/* Real Transactions Search */}
          <div className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs space-y-3">
            <div className="flex flex-col lg:flex-row gap-3 justify-between items-center">
              
              <form 
                onSubmit={(e) => { e.preventDefault(); fetchRealTransactions(); }} 
                className="relative w-full lg:w-96"
              >
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={transactionSearch}
                  onChange={(e) => setTransactionSearch(e.target.value)}
                  placeholder="Search by Payment ID, Order ID, student email..."
                  className="w-full pl-9 pr-20 py-2.5 bg-slate-50 dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 rounded-xl text-xs text-slate-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 transition"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  Search
                </button>
              </form>

              <button
                type="button"
                onClick={fetchRealTransactions}
                disabled={loadingTransactions}
                className="p-2 border border-slate-200 dark:border-zinc-700 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 transition cursor-pointer flex items-center space-x-1.5 text-xs font-bold"
                title="Refresh Real Transactions"
              >
                <RefreshCw className={`w-4 h-4 ${loadingTransactions ? 'animate-spin' : ''}`} />
                <span>Refresh Gateway Feed</span>
              </button>

            </div>
          </div>

          {/* Real Transactions Table */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs overflow-hidden">
            {loadingTransactions ? (
              <div className="p-12 text-center text-slate-400">
                <RefreshCw className="w-8 h-8 mx-auto mb-2 animate-spin text-emerald-500" />
                <p className="text-xs font-semibold">Loading real gateway transactions...</p>
              </div>
            ) : realTransactions.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                <CreditCard className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-zinc-600" />
                <h4 className="text-sm font-bold text-slate-700 dark:text-zinc-300 mb-1">No Real Gateway Payments Recorded</h4>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Payments completed through authentic Razorpay checkouts will appear in this audited ledger.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-zinc-850 border-b border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 uppercase font-black tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Payment &amp; Order ID</th>
                      <th className="py-3 px-4">Student &amp; Campus</th>
                      <th className="py-3 px-4">Payment Purpose</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Cryptographic Status</th>
                      <th className="py-3 px-4">Date &amp; Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                    {realTransactions.map((tx) => (
                      <tr key={tx._id} className="hover:bg-slate-50 dark:hover:bg-zinc-850/50 transition">
                        
                        {/* IDs */}
                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            <div className="flex items-center space-x-1 font-mono font-bold text-indigo-600 dark:text-indigo-400 text-[11px]">
                              <span>{tx.payment_id || tx.transaction_ref || 'N/A'}</span>
                              {tx.payment_id && (
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(tx.payment_id, `pay_${tx._id}`)}
                                  className="text-slate-400 hover:text-indigo-600 p-0.5 cursor-pointer"
                                  title="Copy Payment ID"
                                >
                                  {copiedKey === `pay_${tx._id}` ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                </button>
                              )}
                            </div>
                            {tx.order_id && (
                              <p className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                                Order: {tx.order_id}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* Student */}
                        <td className="py-3 px-4">
                          <div>
                            <p className="font-bold text-slate-900 dark:text-zinc-100">{tx.user_name || 'Campus Student'}</p>
                            <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">{tx.user_email}</p>
                            {tx.campus_name && (
                              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium truncate max-w-[170px]">
                                {tx.campus_name}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* Purpose */}
                        <td className="py-3 px-4 max-w-xs">
                          <p className="font-semibold text-slate-800 dark:text-zinc-200 truncate">
                            {tx.description || (tx.type === 'TOPUP' ? 'B-Money Wallet Top-Up' : 'Equipment Rental Escrow')}
                          </p>
                          <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 mt-0.5">
                            {tx.gateway || 'RAZORPAY'}
                          </span>
                        </td>

                        {/* Amount */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                            +₹{Number(tx.amount || 0).toFixed(2)}
                          </span>
                        </td>

                        {/* Cryptographic Status */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            <span>Signature Verified</span>
                          </span>
                        </td>

                        {/* Date */}
                        <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-400">
                          {tx.created_at ? new Date(tx.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent'}
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: MANUAL BANK PAYOUT DISBURSAL MODAL                                */}
      {/* ========================================================================= */}
      {selectedWithdrawalForDisburse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl w-full max-w-xl shadow-2xl flex flex-col overflow-hidden animate-scale-in text-slate-900 dark:text-zinc-100">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between bg-slate-50 dark:bg-zinc-850">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                  <Send className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black">Manual Bank Payout Disbursal</h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Request #{selectedWithdrawalForDisburse.request_id} • Student: <strong className="text-slate-800 dark:text-zinc-200">{selectedWithdrawalForDisburse.user_name}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWithdrawalForDisburse(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteDisburse} className="p-6 space-y-4">
              
              {/* Instructions Callout */}
              <div className="p-3.5 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/80 rounded-2xl text-xs space-y-1.5">
                <p className="font-bold text-indigo-950 dark:text-indigo-200 flex items-center space-x-1.5">
                  <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Manual Disbursal Instructions</span>
                </p>
                <ol className="list-decimal pl-4 space-y-1 text-slate-600 dark:text-zinc-300 text-[11px] leading-relaxed">
                  <li>Open your campus bank portal or UPI application (SBI, HDFC, ICICI, GPay).</li>
                  <li>Transfer exactly <strong className="text-emerald-700 dark:text-emerald-400 font-mono text-xs">₹{selectedWithdrawalForDisburse.amount.toFixed(2)}</strong> to the destination credentials below.</li>
                  <li>Copy the resulting Bank Reference / UTR Number into the field below to confirm settlement.</li>
                </ol>
              </div>

              {/* Payout Destination Card with 1-Click Copy */}
              <div className="p-4 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-200 dark:border-zinc-700 space-y-2 text-xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Beneficiary Payout Destination
                </span>

                {selectedWithdrawalForDisburse.payout_method === 'UPI' ? (
                  <div className="flex items-center justify-between p-2.5 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-700">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">UPI Virtual ID (VPA)</span>
                      <span className="font-mono font-bold text-sm text-purple-700 dark:text-purple-300">
                        {selectedWithdrawalForDisburse.destination_upi || selectedWithdrawalForDisburse.destination_label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(selectedWithdrawalForDisburse.destination_upi || selectedWithdrawalForDisburse.destination_label, 'modal_upi')}
                      className="px-3 py-1.5 bg-purple-100 hover:bg-purple-200 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 font-bold rounded-lg text-xs flex items-center space-x-1 cursor-pointer"
                    >
                      {copiedKey === 'modal_upi' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'modal_upi' ? 'Copied' : 'Copy UPI'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between p-2.5 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-700">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-semibold">Beneficiary Name</span>
                        <span className="font-bold text-slate-900 dark:text-zinc-100 text-xs">
                          {selectedWithdrawalForDisburse.beneficiary_name}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-2.5 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-700">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-semibold">Bank Account Number</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-zinc-100 text-xs">
                          {selectedWithdrawalForDisburse.bank_account}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedWithdrawalForDisburse.bank_account, 'modal_ac')}
                        className="px-3 py-1.5 bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold rounded-lg text-xs flex items-center space-x-1 cursor-pointer"
                      >
                        {copiedKey === 'modal_ac' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'modal_ac' ? 'Copied' : 'Copy A/C'}</span>
                      </button>
                    </div>
                    <div className="flex items-center justify-between p-2.5 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-700">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-semibold">IFSC Code</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-zinc-100 text-xs">
                          {selectedWithdrawalForDisburse.bank_ifsc}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedWithdrawalForDisburse.bank_ifsc, 'modal_ifsc')}
                        className="px-3 py-1.5 bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold rounded-lg text-xs flex items-center space-x-1 cursor-pointer"
                      >
                        {copiedKey === 'modal_ifsc' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'modal_ifsc' ? 'Copied' : 'Copy IFSC'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* UTR Input */}
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-zinc-200 mb-1">
                  Bank / UPI Transaction Reference Number (UTR) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={bankUtrNumber}
                  onChange={(e) => setBankUtrNumber(e.target.value)}
                  placeholder="e.g. 431092839102 or IMPS8391029"
                  required
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 mt-1 block">
                  This reference will be dispatched to the student's notifications and email receipt.
                </span>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-zinc-200 mb-1">
                  Administrative Note (Optional)
                </label>
                <input
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="e.g. Disbursed via University SBI Current Account"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 rounded-xl text-xs text-slate-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setSelectedWithdrawalForDisburse(null)}
                  className="px-4 py-2 bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingDisburse || !bankUtrNumber.trim()}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{submittingDisburse ? 'Confirming...' : 'Confirm Disbursal & Send UTR'}</span>
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: REJECT WITHDRAWAL MODAL                                          */}
      {/* ========================================================================= */}
      {selectedWithdrawalForReject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl w-full max-w-md shadow-2xl flex flex-col overflow-hidden animate-scale-in text-slate-900 dark:text-zinc-100">
            
            <div className="p-5 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between bg-rose-50 dark:bg-rose-950/30">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center font-bold">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-rose-900 dark:text-rose-100">Reject Withdrawal &amp; Refund</h3>
                  <p className="text-xs text-rose-700 dark:text-rose-300">
                    Request #{selectedWithdrawalForReject.request_id} (₹{selectedWithdrawalForReject.amount.toFixed(2)})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWithdrawalForReject(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteReject} className="p-6 space-y-4">
              
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-xl text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                <strong>Automatic Refund:</strong> Rejecting will automatically restore <strong>₹{selectedWithdrawalForReject.amount.toFixed(2)}</strong> back to <strong className="font-bold">{selectedWithdrawalForReject.user_name}</strong>'s wallet balance.
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-zinc-200 mb-1">
                  Select Rejection Reason (Notified to Student):
                </label>
                <select
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:outline-hidden"
                >
                  <option value="Bank account number or IFSC code could not be validated">Bank account number or IFSC code could not be validated</option>
                  <option value="UPI Virtual ID does not exist or is inactive">UPI Virtual ID does not exist or is inactive</option>
                  <option value="Beneficiary account holder name mismatch">Beneficiary account holder name mismatch</option>
                  <option value="Student identity requires re-verification before payout">Student identity requires re-verification before payout</option>
                  <option value="OTHER">Other Custom Reason</option>
                </select>

                {rejectionReason === 'OTHER' && (
                  <input
                    type="text"
                    value={customRejectionReason}
                    onChange={(e) => setCustomRejectionReason(e.target.value)}
                    placeholder="Type custom rejection instructions for student..."
                    required
                    className="w-full mt-2 p-2.5 bg-slate-50 dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 rounded-xl text-xs text-slate-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden"
                  />
                )}
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setSelectedWithdrawalForReject(null)}
                  className="px-4 py-2 bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReject}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer"
                >
                  {submittingReject ? 'Refunding...' : 'Confirm Rejection & Refund'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: STUDENT PROFILE SNAPSHOT MODAL                                   */}
      {/* ========================================================================= */}
      {inspectStudentProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl w-full max-w-md shadow-2xl p-6 space-y-4 animate-scale-in text-slate-900 dark:text-zinc-100">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-zinc-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black">{inspectStudentProfile.user_name}</h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 font-mono">{inspectStudentProfile.user_email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectStudentProfile(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-500 dark:text-zinc-400">College Roll Number:</span>
                <span className="font-mono font-bold">{inspectStudentProfile.college_id}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-500 dark:text-zinc-400">Campus Name:</span>
                <span className="font-semibold">{inspectStudentProfile.campus_name}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-500 dark:text-zinc-400">Hostel &amp; Room:</span>
                <span>{inspectStudentProfile.hostel_block || 'N/A'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-500 dark:text-zinc-400">Phone Contact:</span>
                <span>{inspectStudentProfile.phone || 'N/A'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-500 dark:text-zinc-400">Trust Rating:</span>
                <span className="font-bold text-amber-500">{inspectStudentProfile.trust_score?.toFixed(1) || '5.0'} / 5.0 ★</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500 dark:text-zinc-400">Requested Withdrawal:</span>
                <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                  ₹{inspectStudentProfile.amount.toFixed(2)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setInspectStudentProfile(null)}
              className="w-full py-2.5 bg-slate-200 dark:bg-zinc-800 hover:bg-slate-300 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Close Profile
            </button>

          </div>
        </div>
      )}

    </div>
  );
};

export default AdminFinancialLedgerPanel;
