import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { rentalsApi } from '../api/client';
import { 
  X, 
  Calendar, 
  ShieldCheck, 
  ShieldAlert,
  Wallet, 
  AlertCircle, 
  CheckCircle2, 
  MapPin, 
  Lock,
  QrCode,
  Smartphone,
  Sparkles,
  PlusCircle,
  Upload,
  Clock
} from 'lucide-react';
import CampusPaymentModal from './CampusPaymentModal';

const BookingModal = ({ item, onClose, onSuccess, onOpenAuth }) => {
  const { user, refreshUser, topupWallet } = useAuth();
  const { showToast } = useToast();
  
  // Default to today and tomorrow
  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 2);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(tomorrowStr);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toppingUp, setToppingUp] = useState(false);
  const [showUpiGatewayModal, setShowUpiGatewayModal] = useState(false);
  const [error, setError] = useState('');
  const [bookingResult, setBookingResult] = useState(null);

  // Calculate duration and charges
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = Math.max(0, end - start);
  const rentalDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

  const ratePerDay = Number(item.rental_rate_per_day || 0);
  const securityDeposit = Number(item.security_deposit || 0);
  const rentalFee = ratePerDay * rentalDays;
  const totalPayable = rentalFee + securityDeposit;

  const walletBalance = Number(user?.wallet_balance || 0);
  const hasEnoughBalance = walletBalance >= totalPayable;
  const isOwner = user && String(item.owner_id || item.owner_info?.id) === String(user._id);

  const deficit = Math.max(0, totalPayable - walletBalance);
  const suggestedTopup = Math.max(200, Math.ceil((deficit + 50) / 100) * 100);

  const handleQuickTopup = async (amount = suggestedTopup) => {
    try {
      setToppingUp(true);
      await topupWallet(amount);
      await refreshUser();
      showToast(`₹${amount} added to your campus wallet! You can now reserve this item.`, 'success', 'Wallet Recharged');
      setError('');
    } catch (err) {
      showToast('Failed to top up wallet. Please try again.', 'error', 'Top-Up Failed');
    } finally {
      setToppingUp(false);
    }
  };

  const handleUpiPaymentSuccess = async (txnReceipt) => {
    try {
      setSubmitting(true);
      setError('');
      // If student has a balance deficit, record the wallet topup with full txn audit trail
      if (walletBalance < totalPayable) {
        const topupAmt = Math.max(deficit, suggestedTopup);
        await topupWallet(topupAmt, {
          payment_method: txnReceipt.payment_method,
          transaction_ref: txnReceipt.transaction_ref,
          gateway_app: txnReceipt.gateway_app,
          utr_number: txnReceipt.utr_number,
          escrow_lock_id: txnReceipt.escrow_lock_id
        });
        await refreshUser();
      }

      // Complete booking with escrow lock
      const res = await rentalsApi.book({
        item_id: item._id,
        start_date: startDate,
        end_date: endDate,
        notes: notes,
        payment_method: txnReceipt.payment_method,
        transaction_ref: txnReceipt.transaction_ref,
        gateway_app: txnReceipt.gateway_app,
        utr_number: txnReceipt.utr_number,
        escrow_lock_id: txnReceipt.escrow_lock_id
      });

      setBookingResult(res.data);
      setShowUpiGatewayModal(false);
      await refreshUser();
      showToast(`Reserved '${item.title}'! Handover OTP: ${res.data.handover_otp}`, 'success', 'Booking Confirmed');
      if (onSuccess) onSuccess();
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Failed to complete booking after UPI authorization.';
      setError(errMsg);
      showToast(errMsg, 'error', 'Reservation Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBooking = async (e) => {
    e.preventDefault();
    setError('');

    if (user?.is_blocked) {
      const errMsg = `Account Suspended: ${user.blocked_reason || 'Access restricted by campus administration'}`;
      setError(errMsg);
      showToast(errMsg, 'error', 'Action Restricted');
      return;
    }

    if (user?.role !== 'ADMIN' && user?.id_card_status !== 'VERIFIED') {
      const isPending = user?.id_card_status === 'PENDING_VERIFICATION';
      const errMsg = isPending
        ? 'Your Student ID Card is currently pending administrative approval. You cannot book equipment yet.'
        : 'Student ID Verification Required: Please upload your College ID card to reserve gear.';
      setError(errMsg);
      showToast(errMsg, 'error', 'ID Verification Required');
      return;
    }

    if (isOwner) {
      const errMsg = 'You are the owner of this resource. You cannot rent your own item.';
      setError(errMsg);
      showToast(errMsg, 'error', 'Owner Safeguard');
      return;
    }

    if (end < start) {
      const errMsg = 'Return date must be on or after pickup date.';
      setError(errMsg);
      showToast(errMsg, 'error', 'Invalid Date');
      return;
    }

    if (!hasEnoughBalance) {
      // Auto top-up for the user or prompt them clearly
      const errMsg = `Insufficient wallet balance. You need ₹${totalPayable} but have ₹${walletBalance}. Auto-adding ₹${suggestedTopup}...`;
      setError(errMsg);
      showToast(`Adding ₹${suggestedTopup} to wallet to cover deposit...`, 'info', 'Auto Recharging');
      try {
        await handleQuickTopup(suggestedTopup);
      } catch (e) {
        return;
      }
    }

    try {
      setSubmitting(true);
      const res = await rentalsApi.book({
        item_id: item._id,
        start_date: startDate,
        end_date: endDate,
        notes: notes,
      });

      setBookingResult(res.data);
      await refreshUser();
      showToast(`Reserved '${item.title}'! Handover OTP: ${res.data.handover_otp}`, 'success', 'Booking Confirmed');
      if (onSuccess) onSuccess();
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Failed to complete booking.';
      setError(errMsg);
      showToast(errMsg, 'error', 'Reservation Failed');
    } finally {
      setSubmitting(false);
    }
  };

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div 
      className="fixed inset-0 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 z-50 animate-fade-in-up"
      onClick={onClose}
    >
      <div 
        className="bg-white dark:bg-zinc-950 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200/90 dark:border-zinc-800 animate-scale-in max-h-[92vh] flex flex-col text-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 sm:p-6 relative shrink-0">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 sm:top-5 sm:right-5 text-slate-400 hover:text-white transition cursor-pointer p-1 rounded-full hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Lock className="w-3.5 h-3.5" />
            <span>Escrow Protected Rental</span>
          </div>
          <h2 className="text-xl font-bold text-white line-clamp-1">{item.title}</h2>
          <div className="flex items-center space-x-1.5 text-slate-300 text-xs mt-1">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            <span>Pickup at: {item.pickup_location}</span>
          </div>
        </div>

        {isOwner ? (
          /* Owner View Safeguard */
          <div className="p-8 text-center">
            <div className="w-16 h-16 bg-purple-100 dark:bg-purple-950/60 rounded-2xl flex items-center justify-center mx-auto mb-4 text-purple-600 dark:text-purple-400 shadow-inner">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-black text-slate-900 dark:text-zinc-100 mb-1">Your Published Resource</h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mb-6 leading-relaxed max-w-sm mx-auto">
              You are the registered owner of this item. You cannot rent your own resource. You can monitor bookings and active handovers from the <span className="font-bold text-slate-800 dark:text-zinc-200">My Listed Items</span> tab.
            </p>
            <button
              onClick={onClose}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Back to Campus Catalog
            </button>
          </div>
        ) : bookingResult ? (
          /* Booking Success State with RentAxe Dynamic QR Handover Pass */
          <div className="p-6 text-center">
            <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-950/60 rounded-full flex items-center justify-center mx-auto mb-3 text-emerald-600 dark:text-emerald-400 shadow-inner">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h3 className="text-xl font-black text-slate-900 dark:text-zinc-100 mb-1">Booking Confirmed!</h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mb-4">
              Security deposit of <strong className="text-slate-800 dark:text-zinc-200 font-bold">₹{securityDeposit}</strong> held securely in 100% refundable escrow.
            </p>

            {/* Dynamic QR Handover Pass Box */}
            <div className="bg-gradient-to-b from-indigo-50/80 to-purple-50/80 dark:from-zinc-900 dark:to-zinc-850 border border-indigo-200/80 dark:border-zinc-750 rounded-3xl p-4 mb-4 text-center">
              <div className="inline-flex items-center space-x-1.5 bg-indigo-600 text-white text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full mb-3 shadow-xs">
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>RentAxe Dynamic QR Pass</span>
              </div>

              {/* QR Code Container */}
              <div className="w-44 h-44 bg-white p-3 rounded-2xl shadow-md border border-slate-200 dark:border-zinc-700 mx-auto mb-3 flex items-center justify-center">
                <QRCodeSVG
                  value={JSON.stringify({
                    app: "RentAxe",
                    type: "HANDOVER_VERIFY",
                    rental_id: String(bookingResult._id || item._id),
                    otp: String(bookingResult.handover_otp),
                    item_title: item.title,
                  })}
                  size={152}
                  level="H"
                  includeMargin={false}
                />
              </div>

              {/* Handover OTP */}
              <div className="bg-white/90 dark:bg-zinc-800/90 border border-indigo-100 dark:border-zinc-700 rounded-xl py-2 px-3 inline-block shadow-2xs mb-2">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-400 block tracking-wider">
                  Handover Code
                </span>
                <span className="text-3xl font-black font-mono tracking-widest text-indigo-700 dark:text-indigo-400">
                  {bookingResult.handover_otp}
                </span>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-zinc-400 max-w-xs mx-auto">
                Show this QR code to the owner during physical handover. They can scan it with their camera to instantly activate the rental.
              </p>
            </div>

            <button
              onClick={onClose}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-md"
            >
              Go to My Rentals
            </button>
          </div>
        ) : (
          /* Booking Form */
          <form onSubmit={handleBooking} className="p-4 sm:p-6 overflow-y-auto no-scrollbar">
            {error && (
              <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-xl text-xs flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Date Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Pickup Date</label>
                <div className="relative">
                  <input
                    type="date"
                    value={startDate}
                    min={todayStr}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 rounded-xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Return Date</label>
                <div className="relative">
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 rounded-xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Notes to Owner */}
            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Pickup Notes / Timeslot</label>
              <input
                type="text"
                placeholder="e.g. Free after 4 PM practicals, will collect at hostel lobby"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Escrow Fee Breakdown Card */}
            <div className="bg-slate-50 dark:bg-zinc-900/90 rounded-2xl p-4 border border-slate-200 dark:border-zinc-800 mb-5 text-xs">
              <div className="flex justify-between py-1 text-slate-600 dark:text-zinc-400">
                <span>Rental Duration:</span>
                <span className="font-semibold text-slate-900 dark:text-zinc-100">{rentalDays} {rentalDays === 1 ? 'day' : 'days'}</span>
              </div>
              <div className="flex justify-between py-1 text-slate-600 dark:text-zinc-400">
                <span>Rental Charge (₹{ratePerDay}/day):</span>
                <span className="font-semibold text-slate-900 dark:text-zinc-100">₹{rentalFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between py-1 text-emerald-700 dark:text-emerald-400 font-medium">
                <span className="flex items-center space-x-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Refundable Security Deposit:</span>
                </span>
                <span className="font-bold text-emerald-800 dark:text-emerald-300">₹{securityDeposit.toFixed(2)}</span>
              </div>

              <div className="border-t border-slate-200 dark:border-zinc-800 my-2 pt-2 flex justify-between items-baseline font-bold">
                <span className="text-slate-900 dark:text-zinc-100 text-sm">Total Payable Now:</span>
                <span className="text-indigo-600 dark:text-indigo-400 text-lg">₹{totalPayable.toFixed(2)}</span>
              </div>

              <div className="flex justify-between items-center pt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                <span>Your Wallet Balance:</span>
                <span className={hasEnoughBalance ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-600 dark:text-rose-400 font-bold'}>
                  ₹{walletBalance.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Quick 1-Click Top-Up Assistance if low balance */}
            {!hasEnoughBalance && (
              <div className="mb-4 p-3.5 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/60 rounded-2xl">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center space-x-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>Wallet Deposit Top-Up Needed</span>
                  </span>
                  <span className="text-[10px] font-black text-amber-800 dark:text-amber-200 bg-amber-200/70 dark:bg-amber-900/60 px-2 py-0.5 rounded-full">
                    Short by ₹{deficit.toFixed(0)}
                  </span>
                </div>
                <p className="text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed mb-3">
                  This rental requires a 100% refundable security deposit of ₹{securityDeposit}. Add funds or checkout directly via Campus UPI:
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowUpiGatewayModal(true)}
                    className="flex-1 py-2 px-3 bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-700 hover:to-indigo-700 text-white font-black text-xs rounded-xl shadow-xs transition flex items-center justify-center space-x-1.5 cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5 text-amber-300" />
                    <span>Pay with Campus UPI Gateway →</span>
                  </button>
                  <button
                    type="button"
                    disabled={toppingUp}
                    onClick={() => handleQuickTopup(suggestedTopup)}
                    className="py-2 px-3 bg-white dark:bg-zinc-850 hover:bg-indigo-50 dark:hover:bg-zinc-800 text-indigo-700 dark:text-indigo-300 font-bold text-xs rounded-xl border border-indigo-200 dark:border-indigo-800 transition cursor-pointer shadow-2xs"
                  >
                    <span>+ ₹{suggestedTopup}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Account Suspended Notice */}
            {user?.is_blocked && (
              <div className="mb-4 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-2xl text-xs text-red-900 dark:text-red-200 flex items-start space-x-2.5">
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold text-red-800 dark:text-red-300">Account Suspended</span>
                  <p className="text-[11px] text-red-700 dark:text-red-300 leading-relaxed">
                    Your campus account is suspended by administration.
                    {user?.blocked_reason && <span className="italic block mt-0.5">"{user.blocked_reason}"</span>}
                    You cannot reserve or rent equipment.
                  </p>
                </div>
              </div>
            )}

            {/* Student ID Card Verification Warning */}
            {user?.role !== 'ADMIN' && user?.id_card_status !== 'VERIFIED' && (
              <div className="mb-4 p-3.5 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/60 rounded-2xl text-xs space-y-2">
                <div className="flex items-center space-x-1.5 font-bold text-amber-900 dark:text-amber-200">
                  <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>College ID Card Required to Rent</span>
                </div>
                <p className="text-[11px] text-amber-800/90 dark:text-amber-300 leading-relaxed">
                  {user?.id_card_status === 'PENDING_VERIFICATION' ? (
                    '⏳ Your submitted College ID card is under review by campus administration. Equipment renting will unlock as soon as moderation approves it.'
                  ) : user?.id_card_status === 'REJECTED' ? (
                    `❌ Your ID card was rejected (${user?.id_card_rejection_reason || 'Unreadable document'}). Please upload a valid ID proof.`
                  ) : (
                    '🔒 For campus trust and theft prevention, all students must complete College ID Card verification before borrowing equipment.'
                  )}
                </p>
                {user?.id_card_status !== 'PENDING_VERIFICATION' && onOpenAuth && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuth('register', 'ID_CARD');
                    }}
                    className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs transition cursor-pointer flex items-center justify-center space-x-1.5 shadow-xs"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload College ID Card Now →</span>
                  </button>
                )}
              </div>
            )}

            {/* Submit Actions Grid */}
            <div className="space-y-2.5">
              {/* Primary UPI Checkout Button */}
              <button
                type="button"
                disabled={submitting || user?.is_blocked || (user?.role !== 'ADMIN' && user?.id_card_status !== 'VERIFIED')}
                onClick={() => setShowUpiGatewayModal(true)}
                className="w-full py-3 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white rounded-xl font-black text-xs sm:text-sm shadow-md shadow-emerald-500/20 transition-all cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Smartphone className="w-4 h-4 text-amber-300" />
                <span>Pay via Campus UPI Sandbox (₹{totalPayable.toFixed(2)})</span>
              </button>

              {/* Wallet Direct Booking Button */}
              {hasEnoughBalance && (
                <button
                  type="submit"
                  disabled={submitting || user?.is_blocked || (user?.role !== 'ADMIN' && user?.id_card_status !== 'VERIFIED')}
                  className="w-full py-2.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-750 text-slate-800 dark:text-zinc-200 rounded-xl font-bold text-xs transition flex items-center justify-center space-x-2 border border-slate-200 dark:border-zinc-700 cursor-pointer disabled:opacity-50"
                >
                  <Wallet className="w-3.5 h-3.5 text-slate-600 dark:text-zinc-400" />
                  <span>
                    {submitting ? 'Confirming with Escrow...' : `Debit from Campus Wallet (₹${totalPayable.toFixed(2)})`}
                  </span>
                </button>
              )}
            </div>

            <p className="text-[10px] text-center text-slate-400 dark:text-zinc-500 mt-2">
              100% of the ₹{securityDeposit} deposit is instantly refunded upon returning the item in agreed condition.
            </p>
          </form>
        )}
      </div>

      {/* Campus UPI Sandbox Gateway Modal */}
      <CampusPaymentModal
        isOpen={showUpiGatewayModal}
        onClose={() => setShowUpiGatewayModal(false)}
        item={item}
        amount={totalPayable}
        rentalDetails={{
          rentalDays,
          rentalFee,
          securityDeposit,
          totalPayable
        }}
        mode="CHECKOUT"
        onPaymentSuccess={handleUpiPaymentSuccess}
      />
    </div>
  );
};

export default BookingModal;
