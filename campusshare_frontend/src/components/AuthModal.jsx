import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../api/client';
import { 
  X, 
  User, 
  Mail, 
  Lock, 
  Phone, 
  AlertCircle, 
  ShieldCheck, 
  ArrowRight, 
  CheckCircle2, 
  FileText, 
  Upload, 
  RefreshCw, 
  KeyRound, 
  Camera,
  Check,
  Loader2,
  Building2,
  Search,
  Plus,
  ArrowLeft,
  Eye,
  EyeOff
} from 'lucide-react';

const AuthModal = ({ isOpen, onClose, initialMode = 'login', initialStep = 'FORM', originPos = null }) => {
  const { user, login, register, loginWithVerifiedSession, updateUserState, refreshUser } = useAuth();
  const { showToast } = useToast();
  
  const [mode, setMode] = useState(initialMode); // 'login' or 'register'
  const [regStep, setRegStep] = useState(initialStep); // 'FORM' | 'OTP' | 'ID_CARD' | 'SUCCESS'
  const isSubmittingRef = useRef(false);
  const prevIsOpenRef = useRef(false);
  const prevInitialStepRef = useRef(initialStep);
  const prevInitialModeRef = useRef(initialMode);

  // Calculate fly-in trajectory from trigger button coordinates to screen center
  const flyOffsets = React.useMemo(() => {
    if (!originPos || typeof window === 'undefined') {
      return { x: 0, y: 0, hasOrigin: false };
    }
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    return {
      x: Math.round(originPos.x - centerX),
      y: Math.round(originPos.y - centerY),
      hasOrigin: true
    };
  }, [originPos, isOpen]);

  // Campus Directory States (Compulsory Selection & Extensible Database Repository)
  const [campuses, setCampuses] = useState([]);
  const [selectedCampus, setSelectedCampus] = useState(user?.campus_name || '');
  const [campusSearch, setCampusSearch] = useState('');
  const [isCampusDropdownOpen, setIsCampusDropdownOpen] = useState(false);
  const [loadingCampuses, setLoadingCampuses] = useState(false);

  const loadCampuses = async (query = '') => {
    try {
      setLoadingCampuses(true);
      const res = await authApi.getCampuses({ q: query });
      if (res.data?.campuses) {
        setCampuses(res.data.campuses);
      }
    } catch (err) {
      console.warn('Failed to load campuses list:', err);
    } finally {
      setLoadingCampuses(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      const isNewlyOpened = !prevIsOpenRef.current;
      const stepChanged = prevInitialStepRef.current !== initialStep;
      const modeChanged = prevInitialModeRef.current !== initialMode;

      if (isNewlyOpened || stepChanged || modeChanged) {
        setMode(initialMode);
        setRegStep(initialStep);
        setError('');
      }
      loadCampuses();
      if (user?.campus_name) {
        setSelectedCampus(user.campus_name);
      }
    } else {
      setError('');
    }
    prevIsOpenRef.current = isOpen;
    prevInitialStepRef.current = initialStep;
    prevInitialModeRef.current = initialMode;
  }, [isOpen, initialMode, initialStep, user?.campus_name]);

  const handleAddNewCampus = async (nameToAdd) => {
    const trimmed = nameToAdd.trim();
    if (!trimmed) return;
    try {
      setSelectedCampus(trimmed);
      setCampusSearch('');
      setIsCampusDropdownOpen(false);
      await authApi.addCampus({ name: trimmed });
      showToast(`'${trimmed}' registered in campus network!`, 'success', 'Campus Added');
      loadCampuses();
    } catch (err) {
      console.error('Failed to add campus:', err);
    }
  };
  
  // Registration Form States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [hostelBlock, setHostelBlock] = useState('');
  const [phone, setPhone] = useState('');
  
  // OTP Verification States
  const [otp, setOtp] = useState('');
  const [resendTimer, setResendTimer] = useState(60);
  const [resendLoading, setResendLoading] = useState(false);

  // Forgot Password System States
  const [forgotStep, setForgotStep] = useState('EMAIL'); // 'EMAIL' | 'OTP' | 'NEW_PASSWORD' | 'SUCCESS'
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [forgotResendTimer, setForgotResendTimer] = useState(60);
  const [forgotResendLoading, setForgotResendLoading] = useState(false);
  
  // ID Card Upload States
  const [idCardFile, setIdCardFile] = useState(null);
  const [idCardPreview, setIdCardPreview] = useState('');
  const [idCardFileName, setIdCardFileName] = useState('');
  const [idCardFileType, setIdCardFileType] = useState('image'); // 'image' or 'pdf'
  const [idCardFileSize, setIdCardFileSize] = useState('');
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Countdown timer for OTP resend
  useEffect(() => {
    let interval = null;
    if (regStep === 'OTP' && resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [regStep, resendTimer]);

  // Countdown timer for Forgot Password OTP resend
  useEffect(() => {
    let interval = null;
    if (mode === 'forgot' && forgotStep === 'OTP' && forgotResendTimer > 0) {
      interval = setInterval(() => {
        setForgotResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [mode, forgotStep, forgotResendTimer]);

  if (!isOpen) return null;

  // Handle Initial Login or Registration Submit
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || loading) return;
    isSubmittingRef.current = true;
    setError('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const resData = await login(email.trim(), password);
        if (resData?.requires_otp) {
          // Unverified student attempting login! Route to OTP step
          setMode('register');
          setRegStep('OTP');
          setResendTimer(60);
          showToast(
            resData.error || `A 6-digit verification code has been dispatched to ${email.trim()}. Please enter it to verify.`,
            'info',
            'Verification Required'
          );
          return;
        }
        showToast(
          `Welcome back, ${resData?.name?.split(' ')[0] || 'Student'}! You are now logged in.`,
          'success',
          'Login Successful'
        );
        onClose();
      } else {
        // Step 1: Register Account
        if (!name.trim() || !email.trim() || !password || !collegeId.trim()) {
          const msg = 'Please fill in all mandatory fields.';
          setError(msg);
          showToast(msg, 'error', 'Missing Information');
          return;
        }

        const resData = await register({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          college_id: collegeId.trim(),
          hostel_block: hostelBlock.trim() || 'Campus Hostel',
          phone: phone.trim() || '+91 9876543210',
        });

        // Move to Step 2: OTP Verification (User is NOT logged in yet!)
        setRegStep('OTP');
        setResendTimer(60);
        showToast(
          `Verification code sent to ${email.trim()}! Please enter the 6-digit OTP.`,
          'info',
          'Code Sent'
        );
      }
    } catch (err) {
      if (err.response?.data?.requires_otp) {
        setMode('register');
        setRegStep('OTP');
        setResendTimer(60);
        showToast(
          err.response.data.error || `Verification required. A code was sent to ${email.trim()}.`,
          'info',
          'OTP Verification Required'
        );
        return;
      }
      const errMsg = err.response?.data?.error || (mode === 'login' ? 'Invalid email or password.' : 'Failed to register account.');
      setError(errMsg);
      showToast(errMsg, 'error', mode === 'login' ? 'Login Failed' : 'Registration Failed');
    } finally {
      setLoading(false);
      isSubmittingRef.current = false;
    }
  };

  // Step 2: Handle OTP Verification
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || loading) return;
    setError('');
    // Extract only digits to handle any formatting, spaces, dashes
    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (!cleanOtp || cleanOtp.length !== 6) {
      setError('Please enter the full 6-digit verification code sent to your email.');
      return;
    }

    try {
      isSubmittingRef.current = true;
      setLoading(true);
      const res = await authApi.verifyEmailOtp({
        email: email.trim().toLowerCase(),
        otp: cleanOtp
      });

      // ONLY authenticate the student now that OTP is confirmed!
      if (res.data?.token && res.data?.user) {
        loginWithVerifiedSession(res.data.token, res.data.user);
        if (res.data.user.campus_name) {
          setSelectedCampus(res.data.user.campus_name);
        }
      }

      loadCampuses();
      showToast('Email verified successfully! Please select your university campus and upload your College ID.', 'success', 'Email Verified');
      // Transition to Step 3: ID Card Upload
      setRegStep('ID_CARD');
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Invalid verification code. Please check your email and try again.';
      setError(errMsg);
      showToast(errMsg, 'error', 'Verification Failed');
    } finally {
      setLoading(false);
      isSubmittingRef.current = false;
    }
  };

  // Clipboard paste interceptor for OTP input
  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text') || '';
    // Strip everything except digits and take up to 6 digits
    const digits = pasted.replace(/\D/g, '').slice(0, 6);
    if (digits) {
      setOtp(digits);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (resendTimer > 0 || resendLoading || isSubmittingRef.current) return;
    setError('');
    try {
      isSubmittingRef.current = true;
      setResendLoading(true);
      await authApi.resendEmailOtp({ email: email.trim().toLowerCase() });
      setResendTimer(60);
      showToast(`A fresh verification code has been dispatched to ${email.trim()}.`, 'info', 'OTP Resent');
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Failed to resend code. Please try again.';
      setError(errMsg);
      showToast(errMsg, 'error', 'Resend Failed');
    } finally {
      setResendLoading(false);
      isSubmittingRef.current = false;
    }
  };

  // Handle ID Card File Selection (Photo or PDF)
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be under 10MB.');
      return;
    }

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    setIdCardFileType(isPdf ? 'pdf' : 'image');
    setIdCardFileName(file.name);
    setIdCardFileSize((file.size / (1024 * 1024)).toFixed(2) + ' MB');
    setIdCardFile(file);

    const reader = new FileReader();
    reader.onloadend = () => {
      setIdCardPreview(reader.result);
    };
    reader.readAsDataURL(file);
    setError('');
  };

  // Step 3: Handle ID Card Upload Submit
  const handleUploadIdCard = async (e) => {
    e.preventDefault();
    if (!idCardPreview) {
      setError('Please select a photo or PDF of your College ID Card.');
      return;
    }

    if (!selectedCampus || !selectedCampus.trim()) {
      setError('University / Campus name is compulsory for student ID verification. Please select or add your campus.');
      showToast('Please select or add your university campus.', 'error', 'Campus Required');
      return;
    }

    setError('');
    setLoading(true);

    try {
      let res;
      // If FormData file available, upload via FormData with automatic Base64 fallback
      if (idCardFile) {
        try {
          const formData = new FormData();
          formData.append('id_card', idCardFile);
          formData.append('campus_name', selectedCampus.trim());
          res = await authApi.uploadIdCard(formData);
        } catch (uploadErr) {
          if (idCardPreview) {
            res = await authApi.uploadIdCard({
              id_card_data: idCardPreview,
              filename: idCardFileName || idCardFile.name || 'student_id',
              campus_name: selectedCampus.trim()
            });
          } else {
            throw uploadErr;
          }
        }
      } else {
        res = await authApi.uploadIdCard({
          id_card_data: idCardPreview,
          filename: idCardFileName || 'student_id',
          campus_name: selectedCampus.trim()
        });
      }

      if (res.data?.user) {
        updateUserState(res.data.user);
      }

      // Step 4: Show Success message and redirect to Home
      setRegStep('SUCCESS');
      showToast('College ID submitted successfully! Moderation will verify soon.', 'success', 'Verification Pending');

      // Auto-close modal after 2 seconds and direct to home page
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Failed to upload ID card. Please try again.';
      setError(errMsg);
      showToast(errMsg, 'error', 'Upload Failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSkipIdUpload = async () => {
    if (selectedCampus && selectedCampus.trim()) {
      try {
        await authApi.updateCampus({ campus_name: selectedCampus.trim() });
        if (refreshUser) await refreshUser();
      } catch (err) {
        console.warn('Could not save campus name on skip:', err);
      }
    }
    showToast('Welcome to RentAxe! You can upload your Student ID anytime from your profile.', 'info', 'ID Upload Deferred');
    onClose();
  };

  // =========================================================================
  // FORGOT PASSWORD HANDLERS
  // =========================================================================
  const handleForgotEmailSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    const targetEmail = (forgotEmail || email).trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@') || !targetEmail.includes('.')) {
      setError('Please provide a valid registered email address.');
      return;
    }
    setLoading(true);
    try {
      await authApi.forgotPassword({ email: targetEmail });
      setForgotEmail(targetEmail);
      setForgotStep('OTP');
      setForgotResendTimer(60);
      showToast(`Password reset code dispatched to ${targetEmail}!`, 'info', 'Reset Code Sent');
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Failed to dispatch reset code. Please check your email address.';
      setError(errMsg);
      showToast(errMsg, 'error', 'Email Not Found');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotResendOtp = async () => {
    if (forgotResendTimer > 0 || forgotResendLoading) return;
    setForgotResendLoading(true);
    setError('');
    try {
      await authApi.forgotPassword({ email: forgotEmail.trim().toLowerCase() });
      setForgotResendTimer(60);
      showToast(`A fresh password reset code has been sent to ${forgotEmail}.`, 'info', 'Code Resent');
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Failed to resend code. Please try again.';
      setError(errMsg);
      showToast(errMsg, 'error', 'Resend Failed');
    } finally {
      setForgotResendLoading(false);
    }
  };

  const handleForgotOtpSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    const cleanOtp = forgotOtp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setError('Please enter the complete 6-digit verification code.');
      return;
    }
    setLoading(true);
    try {
      await authApi.verifyResetOtp({
        email: forgotEmail.trim().toLowerCase(),
        otp: cleanOtp
      });
      setForgotStep('NEW_PASSWORD');
      showToast('Identity confirmed! Please create your new password.', 'success', 'Code Verified');
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Invalid or expired verification code.';
      setError(errMsg);
      showToast(errMsg, 'error', 'Code Invalid');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    if (!newPassword || newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please ensure both fields are identical.');
      return;
    }
    setLoading(true);
    try {
      const cleanOtp = forgotOtp.replace(/\D/g, '');
      await authApi.resetPassword({
        email: forgotEmail.trim().toLowerCase(),
        otp: cleanOtp,
        new_password: newPassword
      });
      showToast('Password reset successfully! You can now log in.', 'success', 'Password Updated');
      setForgotStep('SUCCESS');
      setEmail(forgotEmail);
      setPassword('');
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Failed to reset password. Please try again.';
      setError(errMsg);
      showToast(errMsg, 'error', 'Reset Failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-backdrop-fade"
      onClick={onClose}
    >
      <div 
        style={flyOffsets.hasOrigin ? {
          '--fly-x': `${flyOffsets.x}px`,
          '--fly-y': `${flyOffsets.y}px`
        } : undefined}
        className={`bg-white dark:bg-zinc-900 rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-200/90 dark:border-zinc-800 max-h-[92vh] overflow-y-auto no-scrollbar ${
          flyOffsets.hasOrigin ? 'animate-fly-from-button' : 'animate-modal-spring'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* ========================================================================= */}
        {/* VIEW 1: STEP SUCCESS (Direct to Home Page)                                */}
        {/* ========================================================================= */}
        {regStep === 'SUCCESS' ? (
          <div className="text-center py-6 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
            </div>
            
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100">College ID Submitted Successfully!</h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-2 px-2 leading-relaxed">
                Our campus moderation team will verify your credentials soon. Your account is active and you can now explore the platform.
              </p>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center justify-center space-x-1.5"
              >
                <span>Go to Home Page Now</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">Directing automatically in 2 seconds...</p>
            </div>
          </div>
        ) : regStep === 'ID_CARD' ? (
          /* ========================================================================= */
          /* VIEW 2: STEP ID CARD UPLOAD (Photo or PDF)                                */
          /* ========================================================================= */
          <div>
            <div className="flex justify-between items-start mb-5">
              <div>
                <div className="flex items-center space-x-1.5 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-400">Email Verified &#10003;</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
                  {user?.id_card_status === 'REJECTED' ? 'Re-upload Student ID Card' : 'Upload Student ID Card'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  Upload a photo or PDF of your University ID card, library pass, or admission fee slip.
                </p>
              </div>
              <button 
                onClick={onClose} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {user?.id_card_status === 'REJECTED' && user?.id_card_rejection_reason && (
              <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 p-3 rounded-2xl text-xs space-y-1">
                <p className="font-bold text-rose-900 dark:text-rose-100 flex items-center space-x-1">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Previous ID Submission Rejected:</span>
                </p>
                <p className="pl-5 text-[11px] leading-relaxed text-rose-700 dark:text-rose-300 italic">
                  "{user.id_card_rejection_reason}"
                </p>
                <p className="pl-5 text-[10px] text-rose-600 dark:text-rose-400 font-semibold">
                  Please upload a clearer photo or official document addressing the note above.
                </p>
              </div>
            )}

            {error && (
              <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-3 py-2.5 rounded-xl text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleUploadIdCard} className="space-y-4">
              
              {/* COMPULSORY CAMPUS SELECTION COMPONENT */}
              <div className="space-y-1.5 relative">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-800 dark:text-zinc-200">
                    Select University / Campus <span className="text-rose-500 font-black">*</span>
                  </label>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Compulsory Node</span>
                  </span>
                </div>

                {/* Dropdown Trigger Box */}
                <div className="relative">
                  <div
                    onClick={() => setIsCampusDropdownOpen(!isCampusDropdownOpen)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer transition border ${
                      selectedCampus 
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-slate-900 dark:text-zinc-100'
                        : 'bg-slate-50 dark:bg-zinc-800 border-slate-300 dark:border-zinc-700 text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    <div className="flex items-center space-x-2 min-w-0">
                      <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate font-bold">
                        {selectedCampus || 'Search or select your university campus...'}
                      </span>
                    </div>
                    <span className="text-[10px] bg-white dark:bg-zinc-700 text-slate-700 dark:text-zinc-200 px-2 py-0.5 rounded-md font-bold shrink-0 border border-slate-200 dark:border-zinc-600 shadow-2xs">
                      {selectedCampus ? 'Change' : 'Choose'}
                    </span>
                  </div>

                  {/* Dropdown Menu Overlay */}
                  {isCampusDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl shadow-2xl p-2.5 z-50 animate-scale-in max-h-64 overflow-y-auto">
                      
                      {/* Live Campus Search Input */}
                      <div className="relative mb-2">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                        <input
                          type="text"
                          placeholder="Type campus name (e.g. IIT, BITS, NIT, VIT, LPU)..."
                          value={campusSearch}
                          onChange={(e) => {
                            setCampusSearch(e.target.value);
                            loadCampuses(e.target.value);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (campusSearch.trim()) {
                                handleAddNewCampus(campusSearch);
                              }
                            }
                          }}
                          className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg text-slate-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-hidden focus:ring-1 focus:ring-emerald-500"
                          autoFocus
                        />
                      </div>

                      {/* Filtered Campus List */}
                      <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                        {campuses.length === 0 && !campusSearch.trim() && (
                          <div className="p-3 text-center text-slate-500 dark:text-zinc-400 text-xs space-y-1">
                            <Building2 className="w-5 h-5 mx-auto text-emerald-600/70 dark:text-emerald-400/70" />
                            <p className="font-semibold text-slate-700 dark:text-zinc-200">No colleges registered yet.</p>
                            <p className="text-[10px] text-slate-400 dark:text-zinc-500">Type your college name above to add it to the directory!</p>
                          </div>
                        )}
                        {campuses.map((c) => (
                          <div
                            key={c._id || c.name}
                            onClick={() => {
                              setSelectedCampus(c.name);
                              setIsCampusDropdownOpen(false);
                              setCampusSearch('');
                              setError('');
                            }}
                            className={`p-2 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer transition ${
                              selectedCampus === c.name
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-700'
                                : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span className="truncate pr-2">{c.name}</span>
                            {c.code && (
                              <span className="text-[9px] font-mono font-bold bg-slate-200 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300 px-1.5 py-0.5 rounded shrink-0">
                                {c.code}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Manual Campus Addition Button (If typed campus is not in dropdown) */}
                      {campusSearch.trim() && !campuses.some(c => c.name.toLowerCase() === campusSearch.trim().toLowerCase()) && (
                        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                          <button
                            type="button"
                            onClick={() => handleAddNewCampus(campusSearch)}
                            className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer shadow-xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span className="truncate">Add & Select: "{campusSearch.trim()}"</span>
                          </button>
                          <p className="text-[9px] text-zinc-400 mt-1 text-center">
                            This campus will be saved and visible to other students in the dropdown.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Upload Dropzone */}
              <div className="border-2 border-dashed border-indigo-200 dark:border-indigo-900/60 hover:border-indigo-400 dark:hover:border-indigo-600 rounded-2xl p-4 bg-indigo-50/40 dark:bg-indigo-950/20 transition text-center relative group">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                />

                {idCardPreview ? (
                  <div className="space-y-2 py-2">
                    {idCardFileType === 'pdf' ? (
                      <div className="flex items-center justify-center space-x-3 bg-white dark:bg-zinc-800 p-3 rounded-xl border border-indigo-100 dark:border-indigo-900/60 shadow-2xs">
                        <FileText className="w-8 h-8 text-rose-600 shrink-0" />
                        <div className="text-left overflow-hidden">
                          <p className="text-xs font-bold text-slate-800 dark:text-zinc-200 truncate max-w-[200px]">{idCardFileName}</p>
                          <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-medium">PDF Document &bull; {idCardFileSize}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="relative mx-auto max-w-[240px] rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-700 shadow-xs">
                        <img src={idCardPreview} alt="ID Preview" className="w-full h-32 object-cover" />
                        <div className="absolute bottom-1 right-1 bg-black/60 text-white text-[9px] px-1.5 py-0.5 rounded font-mono">
                          {idCardFileSize}
                        </div>
                      </div>
                    )}
                    <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline block pt-1">
                      Click to choose a different photo or PDF
                    </span>
                  </div>
                ) : (
                  <div className="py-6 space-y-2">
                    <div className="w-12 h-12 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mx-auto shadow-2xs">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">Click to upload College ID Card</p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">Supports JPG, PNG, WEBP, or PDF (Max 10MB)</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 rounded-xl p-3 text-[11px] text-amber-800 dark:text-amber-300 flex items-start space-x-2">
                <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>Your student ID card is securely stored and reviewed solely by campus moderation to ensure community safety.</span>
              </div>

              <button
                type="submit"
                disabled={loading || !idCardPreview}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center justify-center space-x-1.5"
              >
                <span>{loading ? 'Submitting ID...' : 'Submit ID & Complete Verification'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleSkipIdUpload}
                className="w-full py-2 text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200 text-xs font-semibold transition cursor-pointer text-center"
              >
                Skip ID upload for now & explore campus
              </button>
            </form>
          </div>
        ) : regStep === 'OTP' ? (
          /* ========================================================================= */
          /* VIEW 3: STEP EMAIL OTP VERIFICATION                                       */
          /* ========================================================================= */
          <div>
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="flex items-center space-x-1.5 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
                  <KeyRound className="w-4 h-4" />
                  <span>Email Verification</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">Enter Verification Code</h2>
                <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  <span>Sent to: <span className="font-bold text-slate-800 dark:text-zinc-200">{email}</span></span>
                  <button
                    type="button"
                    onClick={() => {
                      setRegStep('FORM');
                      setError('');
                    }}
                    className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold cursor-pointer"
                  >
                    (Change)
                  </button>
                </div>
              </div>
              <button 
                onClick={onClose} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Spam / Junk Notice Box */}
            <div className="mb-4 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/60 rounded-2xl p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <div className="flex items-center space-x-1.5 font-bold text-amber-950 dark:text-amber-100">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Can't find the email in your Inbox?</span>
              </div>
              <p className="pl-5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                Please check your <strong>Spam</strong>, <strong>Junk</strong>, or <strong>Promotions</strong> folder! Google Mail sometimes places automated verification codes from new senders in Spam.
              </p>
            </div>

            {error && (
              <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-3 py-2.5 rounded-xl text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">Enter 6-Digit Code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onPaste={handleOtpPaste}
                  placeholder="000000"
                  className="w-full py-3.5 text-center text-2xl font-mono font-bold tracking-[10px] border-2 border-indigo-200 dark:border-indigo-900/80 focus:border-indigo-600 rounded-2xl focus:outline-hidden bg-slate-50 dark:bg-zinc-800 text-indigo-900 dark:text-indigo-300 shadow-inner"
                  autoFocus
                  required
                />
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1.5 text-center">
                  Valid for 10 minutes &bull; Paste friendly (spaces/dashes handled automatically)
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || otp.replace(/\D/g, '').length !== 6}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center justify-center space-x-1.5"
              >
                <span>{loading ? 'Verifying OTP...' : 'Verify Code & Continue'}</span>
                <Check className="w-4 h-4" />
              </button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  disabled={resendTimer > 0 || resendLoading}
                  onClick={handleResendOtp}
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 disabled:text-slate-400 dark:disabled:text-zinc-600 cursor-pointer disabled:cursor-not-allowed inline-flex items-center space-x-1"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${resendLoading ? 'animate-spin' : ''}`} />
                  <span>
                    {resendTimer > 0 
                      ? `Resend code in ${resendTimer}s` 
                      : 'Resend Verification Code'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        ) : mode === 'forgot' ? (
          /* ========================================================================= */
          /* VIEW 5: FORGOT PASSWORD FLOW                                              */
          /* ========================================================================= */
          <div>
            {/* Header */}
            <div className="flex justify-between items-start mb-6">
              <div>
                <div className="flex items-center space-x-1.5 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
                  <KeyRound className="w-4 h-4" />
                  <span>Account Recovery</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
                  {forgotStep === 'SUCCESS' ? 'Password Reset Complete' : 'Reset Your Password'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  {forgotStep === 'EMAIL' && 'Enter your registered email to receive a 6-digit security code'}
                  {forgotStep === 'OTP' && `Enter the 6-digit code sent to ${forgotEmail}`}
                  {forgotStep === 'NEW_PASSWORD' && 'Create a new secure password for your account'}
                  {forgotStep === 'SUCCESS' && 'Your credentials have been updated successfully'}
                </p>
              </div>
              <button 
                onClick={onClose} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-3 py-2.5 rounded-xl text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Sub-step 1: Email Form */}
            {forgotStep === 'EMAIL' && (
              <form onSubmit={handleForgotEmailSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      placeholder="e.g. student@gmail.com or student@campus.edu"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center justify-center space-x-1.5"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Sending Security Code...</span>
                    </>
                  ) : (
                    <>
                      <span>Send 6-Digit Reset Code</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className="text-xs font-bold text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer inline-flex items-center space-x-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Return to Sign In</span>
                  </button>
                </div>
              </form>
            )}

            {/* Sub-step 2: OTP Verification Form */}
            {forgotStep === 'OTP' && (
              <form onSubmit={handleForgotOtpSubmit} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                      6-Digit Security Code
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep('EMAIL');
                        setError('');
                      }}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Change Email
                    </button>
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="• • • • • •"
                      value={forgotOtp}
                      onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="w-full pl-9 pr-3 py-2 font-mono text-center tracking-widest text-base font-bold bg-white dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 placeholder-zinc-400 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || forgotOtp.replace(/\D/g, '').length !== 6}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center justify-center space-x-1.5"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Verifying Code...</span>
                    </>
                  ) : (
                    <>
                      <span>Confirm Code & Proceed</span>
                      <Check className="w-4 h-4" />
                    </>
                  )}
                </button>

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    disabled={forgotResendTimer > 0 || forgotResendLoading}
                    onClick={handleForgotResendOtp}
                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 disabled:text-slate-400 dark:disabled:text-zinc-600 cursor-pointer disabled:cursor-not-allowed inline-flex items-center space-x-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${forgotResendLoading ? 'animate-spin' : ''}`} />
                    <span>
                      {forgotResendTimer > 0 
                        ? `Resend code in ${forgotResendTimer}s` 
                        : 'Resend Security Code'}
                    </span>
                  </button>
                </div>

                <div className="pt-2 text-center border-t border-slate-100 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className="text-xs font-bold text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer inline-flex items-center space-x-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Cancel and Return to Sign In</span>
                  </button>
                </div>
              </form>
            )}

            {/* Sub-step 3: New Password Form */}
            {forgotStep === 'NEW_PASSWORD' && (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      placeholder="Minimum 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2 bg-white dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 placeholder-zinc-400 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      required
                      minLength={6}
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2 bg-white dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 placeholder-zinc-400 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {confirmPassword && newPassword !== confirmPassword && (
                    <p className="text-[11px] text-rose-500 font-medium mt-1">Passwords do not match</p>
                  )}
                  {confirmPassword && newPassword === confirmPassword && (
                    <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center space-x-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Passwords match</span>
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading || !newPassword || newPassword.length < 6 || newPassword !== confirmPassword}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center justify-center space-x-1.5"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Saving New Password...</span>
                    </>
                  ) : (
                    <>
                      <span>Save Password & Continue</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Sub-step 4: Success Confirmation */}
            {forgotStep === 'SUCCESS' && (
              <div className="text-center py-6">
                <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-emerald-200 dark:border-emerald-800 shadow-lg shadow-emerald-500/10">
                  <CheckCircle2 className="w-8 h-8 stroke-[2.2]" />
                </div>
                <h3 className="text-lg font-black text-slate-900 dark:text-zinc-100 mb-1">
                  Credentials Updated Successfully!
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto mb-6 leading-relaxed">
                  Your password has been changed. You can now sign in using your updated password.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center justify-center space-x-1.5 btn-tactile"
                >
                  <span>Sign In with New Password</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        ) : (
          /* ========================================================================= */
          /* VIEW 4: STEP FORM (Login or Initial Registration)                         */
          /* ========================================================================= */
          <div>
            {/* Header */}
            <div className="flex justify-between items-start mb-6">
              <div>
                <div className="flex items-center space-x-1.5 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Campus Verified</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
                  {mode === 'login' ? 'Welcome Back' : 'Create Student Account'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  {mode === 'login' 
                    ? 'Sign in to access your campus rentals and wallet' 
                    : 'Join with any personal or campus email (OTP verified)'}
                </p>
              </div>
              <button 
                onClick={onClose} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switch Tabs with Animated Pill */}
            <div className="relative flex bg-slate-100 dark:bg-zinc-800/90 p-1.5 rounded-2xl mb-5 select-none">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); }}
                className={`flex-1 py-2.5 text-xs font-black rounded-xl transition-all duration-300 cursor-pointer ${
                  mode === 'login' 
                    ? 'bg-white dark:bg-zinc-900 text-indigo-700 dark:text-indigo-400 shadow-md scale-100' 
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:scale-[0.98]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); }}
                className={`flex-1 py-2.5 text-xs font-black rounded-xl transition-all duration-300 cursor-pointer ${
                  mode === 'register' 
                    ? 'bg-white dark:bg-zinc-900 text-indigo-700 dark:text-indigo-400 shadow-md scale-100' 
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:scale-[0.98]'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-3 py-2.5 rounded-xl text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Full Name</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="e.g. Rahul Sharma"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">College Roll / Reg No.</label>
                      <input
                        type="text"
                        placeholder="e.g. 12014522"
                        value={collegeId}
                        onChange={(e) => setCollegeId(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Hostel / Campus Room</label>
                      <input
                        type="text"
                        placeholder="e.g. Block B, 304"
                        value={hostelBlock}
                        onChange={(e) => setHostelBlock(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Phone Number</label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="tel"
                        placeholder="e.g. +91 9876543210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  {mode === 'register' ? 'Email Address (Personal or University Email)' : 'Email Address'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    placeholder="e.g. student@gmail.com or student@campus.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">Password</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setForgotEmail(email.trim());
                        setForgotOtp('');
                        setNewPassword('');
                        setConfirmPassword('');
                        setForgotStep('EMAIL');
                        setMode('forgot');
                      }}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 hover:underline cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-850 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center justify-center space-x-1.5 pt-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>{mode === 'login' ? 'Signing In...' : 'Sending Verification Code...'}</span>
                  </>
                ) : (
                  <>
                    <span>
                      {mode === 'login' 
                        ? 'Sign In to RentAxe' 
                        : 'Continue to Email OTP & ID Card'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}

      </div>
    </div>
  );
};

export default AuthModal;
