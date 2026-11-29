import React, { useState, useEffect } from 'react';

const FUNNY_DOG_MESSAGES = [
  { text: "Good boy fetching verified campus gear...", emoji: "🎾", sub: "Sniffing across college nodes" },
  { text: "Wagging tail at 120 FPS... almost ready!", emoji: "🐶", sub: "Running peer-to-peer checks" },
  { text: "Digging up your records like a golden bone...", emoji: "🦴", sub: "MongoDB query in flight" },
  { text: "B-Money Security Dog guarding the escrow vault...", emoji: "🐕‍🦺", sub: "100% refundable guarantee active" },
  { text: "Prancing through the campus quad with zero latency...", emoji: "🐩", sub: "Dual-party handover synchronization" },
  { text: "Double-checking ID credentials with puppy-dog eyes...", emoji: "🥺", sub: "Admin verification inspection" },
  { text: "Barking at server latency... Woof woof!", emoji: "🐕💨", sub: "Fast transit mode engaged" }
];

const DOG_EMOJIS = ["🐶", "🐕", "🦮", "🐕‍🦺", "🐩"];
const BARK_WORDS = ["Woof!", "Bark! 🦴", "Arf! 🎾", "Awoo! 🌕", "Yip! 🐾", "Pant pant! 🥩"];

const DogLoader = ({
  fullScreen = false,
  message = null,
  subtext = null,
  size = "huge"
}) => {
  const [msgIdx, setMsgIdx] = useState(0);
  const [dogIdx, setDogIdx] = useState(0);
  const [barkIdx, setBarkIdx] = useState(0);
  const [isPet, setIsPet] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setMsgIdx((prev) => (prev + 1) % FUNNY_DOG_MESSAGES.length);
      setDogIdx((prev) => (prev + 1) % DOG_EMOJIS.length);
      setBarkIdx((prev) => (prev + 1) % BARK_WORDS.length);
    }, 1800);
    return () => clearInterval(timer);
  }, []);

  const currentMsg = message || FUNNY_DOG_MESSAGES[msgIdx].text;
  const currentSub = subtext || FUNNY_DOG_MESSAGES[msgIdx].sub;
  const activeDog = DOG_EMOJIS[dogIdx];

  const content = (
    <div className="relative flex flex-col items-center justify-center p-6 text-center select-none overflow-hidden">
      
      {/* Background Pulsing Aura */}
      <div className="absolute w-56 h-56 rounded-full bg-gradient-to-tr from-emerald-500/20 via-indigo-500/15 to-amber-500/20 blur-2xl animate-dog-aura pointer-events-none" />
      <div className="absolute w-40 h-40 rounded-full border border-emerald-500/30 dark:border-emerald-400/20 animate-ping opacity-25 pointer-events-none" />

      {/* Main Dog Stage */}
      <div 
        className="relative w-44 h-44 flex items-center justify-center mb-2 cursor-pointer group"
        onClick={() => setIsPet(true)}
        onAnimationEnd={() => setIsPet(false)}
        title="Click to pet the good boy!"
      >
        {/* Floating Bark Speech Bubble */}
        <div className="absolute -top-3 -right-2 z-20 animate-bark-bubble pointer-events-none">
          <div className="bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-[11px] font-black px-3 py-1 rounded-full shadow-lg border border-amber-300 dark:border-amber-500/40 flex items-center space-x-1">
            <span>{BARK_WORDS[barkIdx]}</span>
          </div>
        </div>

        {/* Orbiting Golden Bone */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="animate-orbit-bone text-2xl filter drop-shadow-md">
            🦴
          </div>
        </div>

        {/* Orbiting Tennis Ball */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="animate-orbit-ball text-xl filter drop-shadow-md">
            🎾
          </div>
        </div>

        {/* Central Bouncing Dog */}
        <div 
          className={`relative z-10 transition-transform duration-300 select-none ${
            isPet ? 'scale-125 rotate-12' : ''
          }`}
        >
          <div className="text-6xl sm:text-7xl animate-dog-bounce filter drop-shadow-xl hover:scale-110 transition-transform">
            {activeDog}
          </div>
          
          {/* Animated Wagging Tail Behind */}
          <div className="absolute -bottom-1 -right-3 text-2xl animate-tail-wag pointer-events-none opacity-80">
            〰️
          </div>
        </div>

        {/* Puppy Sprinting Back and Forth Underneath */}
        <div className="absolute -bottom-2 w-32 flex justify-center pointer-events-none overflow-hidden h-7">
          <div className="animate-dog-sprint text-lg opacity-85">
            🐕‍🦺💨
          </div>
        </div>
      </div>

      {/* Bouncing Paw Trail */}
      <div className="flex items-center space-x-3 mb-4 text-base opacity-75">
        <span className="animate-paw-1 text-emerald-600 dark:text-emerald-400">🐾</span>
        <span className="animate-paw-2 text-indigo-500 dark:text-indigo-400">🐾</span>
        <span className="animate-paw-3 text-amber-500 dark:text-amber-400">🐾</span>
        <span className="animate-paw-4 text-teal-500 dark:text-teal-400">🐾</span>
      </div>

      {/* Dynamic Cycling Funny Dog Message */}
      <div className="max-w-sm px-4">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[11px] font-black text-emerald-700 dark:text-emerald-300 uppercase tracking-wider mb-2 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>RentAxe Campus Pup • Fetching Data</span>
        </div>

        <h3 className="text-base sm:text-lg font-black text-zinc-900 dark:text-white tracking-tight leading-snug transition-all duration-300">
          {currentMsg}
        </h3>

        <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium mt-1">
          {currentSub}
        </p>
      </div>

      {/* Playful Bone Progress Bar */}
      <div className="w-48 sm:w-56 h-2 bg-zinc-200 dark:bg-zinc-800 rounded-full mt-4 overflow-hidden relative shadow-inner">
        <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500 via-teal-400 to-indigo-500 w-full animate-pulse rounded-full" />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 dark:via-white/20 to-transparent w-full animate-[shimmerSweep_1.5s_infinite]" />
      </div>

      <div className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-2 font-mono flex items-center space-x-1.5">
        <span>Tip: Click the doggy to pet him!</span>
        <span>🦴✨</span>
      </div>

    </div>
  );

  if (fullScreen) {
    return (
      <div 
        className="fixed inset-0 z-[9999] backdrop-blur-md bg-white/85 dark:bg-zinc-950/90 flex flex-col items-center justify-center transition-all duration-300 animate-in fade-in zoom-in-95 pointer-events-auto"
        role="status"
        aria-live="polite"
      >
        <div className="bg-white/90 dark:bg-zinc-900/90 p-8 rounded-3xl border border-zinc-200/80 dark:border-zinc-800/80 shadow-2xl backdrop-blur-xl max-w-md w-full mx-4">
          {content}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full py-12 flex items-center justify-center">
      {content}
    </div>
  );
};

export default DogLoader;
