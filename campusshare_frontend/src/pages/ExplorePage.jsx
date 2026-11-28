import React, { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { itemsApi, analyticsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { dataCache } from '../utils/dataCache';
import ItemCard from '../components/ItemCard';
import BookingModal from '../components/BookingModal';
import EditItemModal from '../components/EditItemModal';
import DeleteItemModal from '../components/DeleteItemModal';
import { 
  Search, 
  Sparkles, 
  SlidersHorizontal, 
  PlusCircle, 
  ShieldCheck, 
  PackageOpen,
  X,
  Edit2,
  Trash2,
  Tag,
  CheckCircle2,
  MapPin,
  Star,
  Lock,
  KeyRound,
  Camera,
  Wallet,
  ArrowRight,
  Zap,
  Smartphone,
  ArrowUpRight,
  Building2,
  GraduationCap,
  Users
} from 'lucide-react';

const CATEGORIES = [
  "All",
  "Electronics",
  "Books",
  "Lab & Academic",
  "Sports",
  "Cycles & Mobility",
  "Audio & Music",
  "Clothing & Costumes",
  "Project Kits"
];

const HERO_FEATURED_GEAR = [
  {
    id: 'hero-1',
    name: 'Casio fx-991CW ClassWiz',
    shortName: 'Casio 991CW',
    category: 'Electronics',
    rate: 30,
    deposit: 200,
    location: 'Ramanujan Hostel, Block B',
    status: 'Escrow Locked ✓',
    badgeStyle: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
    tag: 'Math & Physics Practicals',
    image: 'https://images.unsplash.com/photo-1594980596870-8aa52a78d8cd?w=600&auto=format&fit=crop&q=80',
    searchQuery: 'Casio'
  },
  {
    id: 'hero-2',
    name: 'Sony Alpha A6400 Mirrorless 4K',
    shortName: 'Sony A6400',
    category: 'Media & Optics',
    rate: 350,
    deposit: 2000,
    location: 'Aryabhatta Block C',
    status: 'QR Pass Verified ✓',
    badgeStyle: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    tag: '4K Campus Videography Kit',
    image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600&auto=format&fit=crop&q=80',
    searchQuery: 'Sony'
  },
  {
    id: 'hero-3',
    name: 'Hero Sprint 21-Speed Mountain Bike',
    shortName: 'Geared Cycle',
    category: 'Mobility & Cycles',
    rate: 45,
    deposit: 300,
    location: 'Main Campus Gate Hub',
    status: 'Ready for Pickup ✓',
    badgeStyle: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    tag: 'Daily Campus Commute',
    image: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=600&auto=format&fit=crop&q=80',
    searchQuery: 'Cycle'
  }
];

const ScrollCard = ({ children, direction = 'left', className = '' }) => {
  const [isVisible, setIsVisible] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      {
        threshold: 0.12,
        rootMargin: '0px 0px -40px 0px'
      }
    );

    const el = cardRef.current;
    if (el) {
      observer.observe(el);
    }

    return () => {
      if (el) {
        observer.unobserve(el);
      }
    };
  }, []);

  return (
    <div
      ref={cardRef}
      className={`transform transition-all duration-1000 cubic-bezier(0.16, 1, 0.3, 1) ${
        isVisible
          ? 'opacity-100 translate-x-0 translate-y-0 scale-100'
          : direction === 'left'
          ? 'opacity-0 -translate-x-12 sm:-translate-x-24 scale-[0.97]'
          : direction === 'right'
          ? 'opacity-0 translate-x-12 sm:translate-x-24 scale-[0.97]'
          : 'opacity-0 translate-y-16 scale-[0.97]'
      } ${className}`}
    >
      {children}
    </div>
  );
};

const ExplorePage = ({ onNavigateToList, onRequireAuth, onOpenAuth }) => {
  const { user } = useAuth();
  const [categories, setCategories] = useState(CATEGORIES);
  const [items, setItems] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [campusFilter, setCampusFilter] = useState("my-campus"); // 'my-campus' | 'all'
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);
  const [bookingItem, setBookingItem] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);

  // Hero Interactive Equipment Showcase State
  const [activeHeroIdx, setActiveHeroIdx] = useState(0);
  const [isHeroHovered, setIsHeroHovered] = useState(false);

  useEffect(() => {
    if (isHeroHovered) return;
    const interval = setInterval(() => {
      setActiveHeroIdx((prev) => (prev + 1) % HERO_FEATURED_GEAR.length);
    }, 4200);
    return () => clearInterval(interval);
  }, [isHeroHovered]);

  useEffect(() => {
    if (user) {
      fetchItems();
      fetchRecommendations();
    } else {
      setItems([]);
      setLoading(false);
    }
    fetchDynamicCategories();
  }, [selectedCategory, sortBy, user, campusFilter]);

  // Listen for real-time item creation/updates to refresh cache
  useEffect(() => {
    const handleItemCreated = () => {
      dataCache.invalidate('items_');
      if (user) fetchItems(true);
    };
    const handleFocusSearch = () => {
      const el = document.getElementById('campus-global-search-input');
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };
    const handleSetCategory = (e) => {
      if (e.detail) {
        setSelectedCategory(e.detail);
      }
    };
    window.addEventListener('campusshare-item-created', handleItemCreated);
    window.addEventListener('campusshare-focus-search', handleFocusSearch);
    window.addEventListener('campusshare-set-category', handleSetCategory);
    return () => {
      window.removeEventListener('campusshare-item-created', handleItemCreated);
      window.removeEventListener('campusshare-focus-search', handleFocusSearch);
      window.removeEventListener('campusshare-set-category', handleSetCategory);
    };
  }, [selectedCategory, sortBy, searchQuery, user, campusFilter]);

  const fetchDynamicCategories = async () => {
    const cached = dataCache.get('categories_list');
    if (cached) {
      setCategories(cached);
      if (dataCache.isFresh('categories_list')) return;
    }
    try {
      const res = await itemsApi.getCategories();
      if (res.data?.categories) {
        const unique = ["All", ...res.data.categories.filter(c => c !== "All")];
        dataCache.set('categories_list', unique, 10 * 60 * 1000);
        setCategories(unique);
      }
    } catch (e) {
      // keep fallback
    }
  };

  const fetchItems = async (forceRefresh = false) => {
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }

    const studentCampus = user.campus_name || '';
    const cacheKey = `items_${selectedCategory}_${sortBy}_${searchQuery.trim()}_${campusFilter}_${studentCampus}`;
    const cached = dataCache.get(cacheKey);

    if (cached && !forceRefresh) {
      setItems(cached);
      setLoading(false);
      if (dataCache.isFresh(cacheKey)) return;
    } else if (!cached) {
      setLoading(true);
    }

    try {
      const params = {
        category: selectedCategory,
        sort: sortBy,
      };
      if (searchQuery.trim()) {
        params.q = searchQuery.trim();
      }
      if (campusFilter === 'my-campus' && studentCampus) {
        params.campus = studentCampus;
      } else if (campusFilter === 'all') {
        params.campus = 'all';
      }

      const res = await itemsApi.list(params);
      const fetchedItems = res.data.items || [];
      dataCache.set(cacheKey, fetchedItems);
      setItems(fetchedItems);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchRecommendations = async () => {
    if (!user) return;
    const recKey = `recs_${selectedCategory}_${user?._id || 'anon'}`;
    const cached = dataCache.get(recKey);
    if (cached) {
      setRecommendations(cached);
      if (dataCache.isFresh(recKey)) return;
    }
    try {
      const res = await analyticsApi.getRecommendations({
        category: selectedCategory === "All" ? "" : selectedCategory,
      });
      const allRecs = res.data.recommendations || [];
      // Do not recommend the student their own items
      const filteredRecs = user
        ? allRecs.filter(it => String(it.owner_info?.id || it.owner_id) !== String(user._id))
        : allRecs;
      dataCache.set(recKey, filteredRecs, 5 * 60 * 1000);
      setRecommendations(filteredRecs);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!user) {
      if (onOpenAuth) onOpenAuth('login');
      return;
    }
    fetchItems(true);
  };

  return (
    <div className="pb-16">
      
      {/* ============================================================== */}
      {/* ASYMMETRIC COMMAND HERO (Linear / Stripe / Vercel Grade)      */}
      {/* ============================================================== */}
      <div className="bg-[#090a0f] text-white pt-8 pb-12 sm:pt-14 sm:pb-16 px-4 sm:px-6 lg:px-8 relative overflow-hidden border-b border-zinc-800/80">
        
        {/* Subtle Architectural Dark Grid & Radial Ambient Lighting */}
        <div className="absolute inset-0 bg-dark-grid opacity-35 pointer-events-none"></div>
        <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-emerald-500/[0.04] rounded-full blur-[120px] pointer-events-none"></div>
        <div className="absolute -bottom-20 -left-20 w-[400px] h-[400px] bg-indigo-500/[0.03] rounded-full blur-[100px] pointer-events-none"></div>

        <div className="max-w-7xl mx-auto relative z-10 w-full">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            
            {/* Left Column: Headline, Command Search, Categories */}
            <div className="lg:col-span-7 flex flex-col items-start pt-2">
              
              {/* Headline */}
              <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-black tracking-[-0.035em] text-white mb-4 leading-[1.08]">
                Campus Gear, <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-200">On Demand.</span>
              </h1>

              {/* Subtitle */}
              <p className="text-zinc-400 text-xs sm:text-sm leading-relaxed mb-6 max-w-xl font-normal">
                Scientific calculators, lab coats, geared cycles, cameras, and robotics hardware — securely rented from verified students in your university halls.
              </p>

              {/* Elevated Floating Command Search Box */}
              <form onSubmit={handleSearchSubmit} className="w-full max-w-xl flex items-center gap-2 p-1.5 bg-white dark:bg-zinc-900/90 rounded-2xl shadow-2xl shadow-black/40 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus-within:ring-2 focus-within:ring-emerald-500/40">
                <div className="flex-1 flex items-center px-3 text-zinc-800 dark:text-zinc-200 min-w-0">
                  <Search className="w-4 h-4 sm:w-5 sm:h-5 text-zinc-400 shrink-0 mr-2.5" />
                  <input
                    id="campus-global-search-input"
                    type="text"
                    placeholder="Search Casio calculators, drafters, geared cycles, DSLR..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-transparent text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 text-xs sm:text-sm focus:outline-hidden font-medium"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-zinc-950 dark:bg-emerald-600 hover:bg-zinc-800 dark:hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl transition cursor-pointer shadow-sm shrink-0 btn-tactile flex items-center space-x-1.5"
                >
                  <span>Search</span>
                </button>
              </form>

              {/* Quick Popular Queries */}
              <div className="flex flex-wrap items-center gap-1.5 mt-3 text-[11px] text-zinc-400">
                <span className="font-semibold text-zinc-500">Quick:</span>
                {[
                  { label: 'Casio fx-991CW', query: 'Casio' },
                  { label: 'Mini Drafter', query: 'Drafter' },
                  { label: 'Geared Cycle', query: 'Cycle' },
                  { label: 'Lab Coat', query: 'Lab Coat' },
                  { label: 'Arduino Kit', query: 'Arduino' }
                ].map(item => (
                  <button
                    type="button"
                    key={item.label}
                    onClick={() => {
                      setSearchQuery(item.query);
                      setSelectedCategory('All');
                    }}
                    className="px-2.5 py-0.5 rounded-md bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 text-[10px] font-medium border border-zinc-800 hover:border-zinc-700 transition cursor-pointer btn-tactile"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Category Pills */}
              <div className="flex overflow-x-auto items-center gap-1.5 mt-6 max-w-full pb-1 no-scrollbar">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`text-xs px-3.5 py-1.5 rounded-full font-bold transition-all shrink-0 cursor-pointer btn-tactile ${
                      selectedCategory === cat
                        ? "bg-emerald-500 text-zinc-950 shadow-sm shadow-emerald-500/20"
                        : "bg-zinc-900/90 text-zinc-400 border border-zinc-800 hover:text-white hover:border-zinc-700"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

            </div>

            {/* Right Column: Deeply Integrated Holographic Equipment Showcase (Zero Card Box) */}
            <div className="lg:col-span-5 hidden lg:block relative select-none">
              
              {/* Radial Atmosphere Glow & Holographic Stage Rings */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[460px] h-[460px] bg-gradient-to-tr from-emerald-500/15 via-teal-500/10 to-cyan-500/15 rounded-full blur-3xl pointer-events-none animate-pulse-glow"></div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full border border-emerald-500/20 border-dashed animate-[spin_50s_linear_infinite] pointer-events-none"></div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full border border-white/5 pointer-events-none"></div>

              <div 
                onMouseEnter={() => setIsHeroHovered(true)}
                onMouseLeave={() => setIsHeroHovered(false)}
                className="relative z-10"
              >
                {(() => {
                  const currentGear = HERO_FEATURED_GEAR[activeHeroIdx];
                  return (
                    <div key={currentGear.id} className="relative animate-scale-in">
                      
                      {/* Floating HUD Telemetry Badge: Top Left (Escrow Lock) */}
                      <div className="absolute -top-3.5 -left-3.5 z-20 flex items-center space-x-2 px-3 py-1.5 rounded-full bg-zinc-950/90 backdrop-blur-md border border-emerald-500/40 shadow-xl shadow-emerald-950/40 text-xs font-bold text-white animate-float">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                        <Lock className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="tracking-tight">₹{currentGear.deposit} Escrow Locked</span>
                      </div>

                      {/* Floating HUD Telemetry Badge: Top Right (Verified QR Protocol) */}
                      <div 
                        className="absolute -top-3.5 -right-3.5 z-20 flex items-center space-x-2 px-3 py-1.5 rounded-full bg-zinc-950/90 backdrop-blur-md border border-indigo-500/40 shadow-xl shadow-indigo-950/40 text-xs font-bold text-white animate-float"
                        style={{ animationDelay: '1.8s' }}
                      >
                        <Zap className="w-3.5 h-3.5 text-indigo-400" />
                        <span className="tracking-tight">Encrypted QR Pass</span>
                      </div>

                      {/* Borderless Organic Visual Canvas */}
                      <div className="relative aspect-16/11 rounded-3xl overflow-hidden bg-zinc-950 border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.85)] group/img">
                        <img
                          src={currentGear.image}
                          alt={currentGear.name}
                          className="w-full h-full object-cover group-hover/img:scale-106 transition-transform duration-700 ease-out"
                        />
                        
                        {/* Futuristic Holographic Laser Scanline */}
                        <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-laser-scan pointer-events-none opacity-80"></div>
                        
                        {/* Smooth bottom cinematic fade that integrates directly with hero background */}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#090a0f] via-transparent to-black/30 pointer-events-none"></div>

                        {/* Floating Hardware Spec Pill Overlay */}
                        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between z-10">
                          <div className="p-2.5 rounded-2xl bg-zinc-950/85 backdrop-blur-md border border-white/10 shadow-lg max-w-[250px]">
                            <div className="flex items-center space-x-1.5 mb-0.5">
                              <span className="text-[9px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30">
                                {currentGear.category}
                              </span>
                              <span className="text-[10px] text-zinc-400 font-mono">100% P2P Handover</span>
                            </div>
                            <h4 className="text-sm font-black text-white tracking-tight truncate">
                              {currentGear.name}
                            </h4>
                            <p className="text-[10px] text-zinc-300 flex items-center space-x-1 mt-0.5">
                              <MapPin className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                              <span className="truncate">{currentGear.location}</span>
                            </p>
                          </div>

                          {/* Floating Rate & Quick Inspect CTA */}
                          <div className="flex flex-col items-end space-y-1.5">
                            <div className="px-3 py-1.5 rounded-2xl bg-emerald-950/90 backdrop-blur-md border border-emerald-500/40 shadow-lg text-right">
                              <span className="text-[9px] text-emerald-300 font-bold uppercase tracking-wider block">Daily Rate</span>
                              <div className="flex items-baseline space-x-0.5">
                                <span className="text-lg font-black text-emerald-400 font-mono">₹{currentGear.rate}</span>
                                <span className="text-[10px] text-zinc-400 font-medium">/d</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setSearchQuery(currentGear.searchQuery);
                                setSelectedCategory('All');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-black text-[11px] shadow-md flex items-center space-x-1 cursor-pointer transition-all duration-200 active:scale-95 group/btn"
                            >
                              <span>Explore</span>
                              <ArrowRight className="w-3 h-3 group-hover/btn:translate-x-0.5 transition-transform" />
                            </button>
                          </div>
                        </div>

                      </div>

                      {/* Integrated Seamless Floating Equipment Selector */}
                      <div className="mt-3.5 flex items-center justify-between p-1.5 rounded-2xl bg-zinc-900/80 backdrop-blur-xl border border-white/[0.08] shadow-lg">
                        <div className="flex items-center space-x-1.5">
                          {HERO_FEATURED_GEAR.map((gear, idx) => {
                            const isSelected = activeHeroIdx === idx;
                            return (
                              <button
                                key={gear.id}
                                type="button"
                                onClick={() => setActiveHeroIdx(idx)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 flex items-center space-x-1.5 cursor-pointer ${
                                  isSelected
                                    ? 'bg-zinc-800 text-white shadow-sm ring-1 ring-emerald-500/50'
                                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
                                }`}
                              >
                                {isSelected && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                )}
                                <span>{gear.shortName}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center space-x-1 text-[10px] font-semibold text-zinc-400 pr-2 hidden sm:flex">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Condition Verified</span>
                        </div>
                      </div>

                    </div>
                  );
                })()}
              </div>

            </div>

          </div>

        </div>
      </div>

      {user ? (
        /* ============================================================== */
        /* AUTHENTICATED STUDENT VIEW: Campus Inventory & Node Exchange  */
        /* (Items listed directly on student's campus, zero clutter)     */
        /* ============================================================== */
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
          
          {/* Catalog Explorer Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-zinc-200/80 dark:border-zinc-800">
            <div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
                {selectedCategory === "All" ? "Available Campus Inventory" : `${selectedCategory}`}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium mt-0.5">
                Showing {items.length} verified item{items.length === 1 ? '' : 's'} available at {user.campus_name || 'your university campus'}
              </p>
            </div>

            <div className="flex items-center space-x-2.5">
              <SlidersHorizontal className="w-4 h-4 text-zinc-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-200 rounded-full px-4 py-2 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/30 cursor-pointer shadow-xs btn-tactile"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating_desc">Highest Peer Rating</option>
              </select>
            </div>
          </div>

          {/* Item Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-80 bg-zinc-100 dark:bg-zinc-900 rounded-3xl animate-pulse"></div>
              ))}
            </div>
          ) : items.length === 0 ? (
            /* Empty State */
            <div className="text-center py-16 bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 p-8 shadow-xs max-w-xl mx-auto my-8">
              <div className="w-14 h-14 bg-zinc-100 dark:bg-zinc-800 rounded-2xl flex items-center justify-center mx-auto mb-4 text-zinc-600 dark:text-zinc-300">
                <PackageOpen className="w-7 h-7 stroke-[1.8]" />
              </div>
              <h3 className="text-lg font-black text-zinc-900 dark:text-white mb-1 tracking-tight">No gear listed yet on {user.campus_name || 'your campus'}</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto mb-6 leading-relaxed">
                Be the first student to list a scientific calculator, drafter, cycle, or lab gear on your campus node!
              </p>
              <button
                onClick={onNavigateToList}
                className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-6 py-3 rounded-full shadow-md shadow-emerald-600/20 btn-tactile cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 stroke-[2.5]" />
                <span>+ List Gear on Your Campus</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {items.map((item, index) => (
                <ItemCard
                  key={item._id}
                  item={item}
                  animationDelayClass={`delay-${(index % 6) + 1}`}
                  onSelect={setSelectedItem}
                  onBook={setBookingItem}
                />
              ))}
            </div>
          )}

        </div>
      ) : (
        /* ============================================================== */
        /* PUBLIC / VISITOR VIEW: Trust Engine & Campus Gateway (NO ITEMS)*/
        /* ============================================================== */
        <>
          {/* POST-HERO HIGH-CONVERSION STUDENT SIGN-UP CARD */}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-8 mb-16 relative z-20">
            <div className="p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-zinc-950 via-zinc-900 to-black text-white border border-emerald-500/40 shadow-2xl shadow-emerald-950/30 relative overflow-hidden">
              {/* Radiant Ambient Back-Glow */}
              <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none animate-pulse-glow"></div>
              <div className="absolute -bottom-10 -left-10 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                {/* Left Column: Headline & Value Proposition */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-[11px] font-black uppercase tracking-wider text-emerald-300">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span>Fast-Track Campus Access &bull; Zero Deposit Theft</span>
                  </div>

                  <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                    Join Your Campus <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300">Equipment Mesh</span>
                  </h2>

                  <p className="text-zinc-300 text-xs sm:text-sm leading-relaxed max-w-xl font-normal">
                    Scientific calculators, lab coats, geared cycles, DSLR cameras, and robotics hardware — securely rented and shared between verified university students in your hostel halls.
                  </p>

                  {/* 4 Feature Badges Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                    <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-left">
                      <Lock className="w-4 h-4 text-emerald-400 mb-1" />
                      <span className="text-[10px] font-bold text-zinc-200 block">100% Escrow</span>
                      <span className="text-[9px] text-zinc-400">Zero deposit loss</span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-left">
                      <Zap className="w-4 h-4 text-indigo-400 mb-1" />
                      <span className="text-[10px] font-bold text-zinc-200 block">QR Handover</span>
                      <span className="text-[9px] text-zinc-400">Hostel verified</span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-left">
                      <Camera className="w-4 h-4 text-amber-400 mb-1" />
                      <span className="text-[10px] font-bold text-zinc-200 block">Photo Audits</span>
                      <span className="text-[9px] text-zinc-400">Zero damage dispute</span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-left">
                      <Wallet className="w-4 h-4 text-purple-400 mb-1" />
                      <span className="text-[10px] font-bold text-zinc-200 block">Instant Payout</span>
                      <span className="text-[9px] text-zinc-400">Direct to UPI</span>
                    </div>
                  </div>
                </div>

                {/* Right Column: 1-Click Action Callout */}
                <div className="lg:col-span-5 flex flex-col items-stretch sm:items-end justify-center space-y-3">
                  <div className="w-full sm:max-w-sm bg-zinc-900/95 border border-zinc-800 rounded-2xl p-5 shadow-xl text-center space-y-3">
                    <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider block">
                      Student Verification Portal
                    </span>

                    <button
                      type="button"
                      onClick={() => onOpenAuth && onOpenAuth('register')}
                      className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-zinc-950 font-black text-sm shadow-lg shadow-emerald-500/25 transition-all transform active:scale-95 cursor-pointer flex items-center justify-center space-x-2"
                    >
                      <span>Create Student Account</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenAuth && onOpenAuth('login')}
                      className="w-full py-3 px-6 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 text-zinc-200 hover:text-white font-bold text-xs border border-zinc-700 transition cursor-pointer flex items-center justify-center space-x-1.5"
                    >
                      <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Already Registered? Sign In</span>
                    </button>

                    <p className="text-[10px] text-zinc-400 pt-1 flex items-center justify-center space-x-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Verified College ID Required &bull; 50+ Campuses</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* CAMPUS VERIFICATION ARCHITECTURE (GIANT SCROLL REVEAL CARDS) */}
          <div id="trust-architecture-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-20 scroll-mt-24">
            
            {/* Section Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 pb-4 border-b border-zinc-200/80 dark:border-zinc-800 text-left">
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block mb-1">
                  Campus Verification Architecture
                </span>
                <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white">
                  Why Campus Students Trust RentAxe
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-md mt-2 sm:mt-0 font-medium leading-relaxed">
                Automated bank-grade escrow locks, in-person QR handovers, and zero platform theft across all university hostels.
              </p>
            </div>

            {/* GIANT SCROLL CARD 1: 100% Refundable Escrow (Sliding from LEFT on Scroll) */}
            <ScrollCard direction="left" className="mb-14">
              <div className="rounded-3xl p-6 sm:p-10 bg-white dark:bg-zinc-900/90 border border-zinc-200/90 dark:border-zinc-800 shadow-xl shadow-zinc-950/5 relative overflow-hidden group">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                  
                  {/* Visual Presentation (Left) */}
                  <div className="lg:col-span-6 w-full">
                    <div className="h-64 sm:h-76 rounded-2xl bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 border border-zinc-800 p-5 relative overflow-hidden flex flex-col justify-between shadow-2xl">
                      <div className="absolute inset-0 bg-dark-grid opacity-35 pointer-events-none"></div>

                      {/* Top Vault Bar */}
                      <div className="flex items-center justify-between relative z-10">
                        <div className="flex items-center space-x-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
                          <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">ICICI Escrow Vault</span>
                        </div>
                        <span className="text-[10px] font-mono text-zinc-300 bg-zinc-800 px-2 py-0.5 rounded-md border border-zinc-700 font-bold">
                          LOCK STATUS: ACTIVE
                        </span>
                      </div>

                      {/* Centerpiece Shield & Live Escrow Balance */}
                      <div className="my-auto text-center relative z-10 flex flex-col items-center">
                        <div className="w-16 h-16 rounded-3xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mb-2 shadow-xl shadow-emerald-500/20 animate-float">
                          <Lock className="w-8 h-8 stroke-[2.2]" />
                        </div>
                        <span className="font-mono text-xl sm:text-2xl font-black text-white tracking-tight">₹500.00 Security Deposit</span>
                        <span className="text-xs text-emerald-400 font-semibold mt-0.5">Secure in Campus Custody &bull; 256-Bit Encrypted</span>
                      </div>

                      {/* Progress Timeline */}
                      <div className="relative z-10 bg-zinc-900/90 rounded-xl p-3 border border-zinc-800 text-xs flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          <span className="text-zinc-300 font-medium">Return Verified by Owner</span>
                        </div>
                        <span className="font-black text-emerald-400 flex items-center space-x-1.5">
                          <span>100% Auto-Refunded</span>
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Content & Benefits (Right) */}
                  <div className="lg:col-span-6 text-left space-y-4">
                    <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black uppercase tracking-wider border border-emerald-500/20">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Financial Custody Protocol</span>
                    </div>

                    <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white leading-tight">
                      100% Refundable Smart Escrow
                    </h3>

                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Deposits are never paid directly to the gear owner. They are safely locked in platform escrow and automatically refunded to the borrower's wallet the minute the gear is returned in verified condition.
                    </p>

                    <div className="space-y-2 pt-2">
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span><strong>Zero Deposit Theft:</strong> Owners cannot hold deposits hostage after rental completion.</span>
                      </div>
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span><strong>Automated Settlement:</strong> No manual paperwork or payment gateway delays.</span>
                      </div>
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span><strong>Bank-Grade Custody:</strong> Backed by structured institutional escrow accounts.</span>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </ScrollCard>

            {/* GIANT SCROLL CARD 2: Dynamic Handover Pass (Sliding from RIGHT on Scroll) */}
            <ScrollCard direction="right" className="mb-14">
              <div className="rounded-3xl p-6 sm:p-10 bg-white dark:bg-zinc-900/90 border border-zinc-200/90 dark:border-zinc-800 shadow-xl shadow-zinc-950/5 relative overflow-hidden group">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                  
                  {/* Content & Benefits (Left) */}
                  <div className="lg:col-span-6 order-2 lg:order-1 text-left space-y-4">
                    <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-black uppercase tracking-wider border border-indigo-500/20">
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Physical Handover Protocol</span>
                    </div>

                    <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white leading-tight">
                      Dynamic Handover Pass & OTP
                    </h3>

                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Equipment handovers take place in person at designated campus hubs — hostel blocks, central library, or student centers. Both parties verify identity with a dynamic, time-limited QR pass and a 4-digit pickup OTP.
                    </p>

                    <div className="space-y-2 pt-2">
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                        <span><strong>In-Person Physical Exchange:</strong> Eliminates courier delays and shipping costs entirely.</span>
                      </div>
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                        <span><strong>Dual-Blind Security:</strong> Gear custody only transfers when the OTP matches the owner's pass.</span>
                      </div>
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                        <span><strong>Campus Closed Mesh:</strong> Only students verified on the same university node can transact.</span>
                      </div>
                    </div>
                  </div>

                  {/* Visual Presentation (Right) */}
                  <div className="lg:col-span-6 order-1 lg:order-2 w-full">
                    <div className="h-64 sm:h-76 rounded-2xl bg-zinc-950 border border-zinc-800 p-5 relative overflow-hidden flex items-center justify-between shadow-2xl">
                      <div className="absolute inset-0 bg-dark-grid opacity-30 pointer-events-none"></div>

                      {/* Giant QR Code with Animated Laser Sweep */}
                      <div className="relative w-36 h-36 sm:w-40 sm:h-40 bg-white p-3 rounded-2xl shrink-0 flex items-center justify-center shadow-2xl">
                        <QRCodeSVG value="rentaxe://verify-pass/8492" size={130} level="M" fgColor="#090a0f" bgColor="#ffffff" />
                        {/* Laser Scan Line Animation */}
                        <div className="absolute left-1 right-1 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent shadow-[0_0_12px_#10b981] animate-laser-scan pointer-events-none"></div>
                      </div>

                      {/* Digital Pass Details */}
                      <div className="flex-1 pl-4 sm:pl-6 text-left relative z-10 flex flex-col justify-between h-36 sm:h-40">
                        <div>
                          <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider block">Encrypted Handover Pass</span>
                          <span className="text-sm sm:text-base font-bold text-white block">Hostel Block Handover</span>
                        </div>

                        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 text-center">
                          <span className="text-[10px] text-zinc-400 block font-semibold mb-0.5">Pickup Verification OTP</span>
                          <span className="font-mono text-xl sm:text-2xl font-black text-emerald-400 tracking-[0.25em] block">8 4 9 2</span>
                        </div>

                        <span className="text-[10px] text-zinc-400 flex items-center space-x-1.5 font-medium">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                          <span>Ready for Camera Scan</span>
                        </span>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </ScrollCard>

            {/* GIANT SCROLL CARD 3: Condition Inspector (Sliding from LEFT on Scroll) */}
            <ScrollCard direction="left" className="mb-14">
              <div className="rounded-3xl p-6 sm:p-10 bg-white dark:bg-zinc-900/90 border border-zinc-200/90 dark:border-zinc-800 shadow-xl shadow-zinc-950/5 relative overflow-hidden group">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                  
                  {/* Visual Presentation (Left) */}
                  <div className="lg:col-span-6 w-full">
                    <div className="h-64 sm:h-76 rounded-2xl bg-zinc-950 border border-zinc-800 p-4 relative overflow-hidden flex gap-3 shadow-2xl">
                      <div className="absolute inset-0 bg-dark-grid opacity-25 pointer-events-none"></div>

                      {/* Photo 1: Pickup Snapshot with Scanner Overlay */}
                      <div className="flex-1 rounded-xl overflow-hidden relative border border-zinc-800 bg-zinc-900">
                        <img
                          src="https://images.unsplash.com/photo-1594980596870-8aa52a78d8cd?w=400&auto=format&fit=crop&q=80"
                          alt="Pickup Condition Scan"
                          className="w-full h-full object-cover opacity-85"
                        />
                        <div className="absolute top-2 left-2 bg-black/85 backdrop-blur-xs text-[9px] font-black text-emerald-400 px-2 py-0.5 rounded-md border border-emerald-500/40">
                          Pickup 10:14 AM
                        </div>
                        {/* Viewfinder crosshair */}
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="w-12 h-12 border border-emerald-400/60 rounded-lg flex items-center justify-center animate-pulse">
                            <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></div>
                          </div>
                        </div>
                        <div className="absolute bottom-2 left-2 right-2 bg-emerald-950/90 backdrop-blur-xs text-[10px] font-bold text-emerald-300 text-center py-1 rounded-md border border-emerald-500/30">
                          Mint Condition Verified ✓
                        </div>
                      </div>

                      {/* Photo 2: Return Snapshot */}
                      <div className="flex-1 rounded-xl overflow-hidden relative border border-zinc-800 bg-zinc-900">
                        <img
                          src="https://images.unsplash.com/photo-1584467735871-8e85353a8413?w=400&auto=format&fit=crop&q=80"
                          alt="Return Condition Scan"
                          className="w-full h-full object-cover opacity-85"
                        />
                        <div className="absolute top-2 left-2 bg-black/85 backdrop-blur-xs text-[9px] font-black text-amber-300 px-2 py-0.5 rounded-md border border-amber-500/40">
                          Return 04:30 PM
                        </div>
                        <div className="absolute bottom-2 left-2 right-2 bg-emerald-950/90 backdrop-blur-xs text-[10px] font-bold text-emerald-300 text-center py-1 rounded-md border border-emerald-500/30">
                          100% Matched &bull; Return Valid ✓
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Content & Benefits (Right) */}
                  <div className="lg:col-span-6 text-left space-y-4">
                    <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-black uppercase tracking-wider border border-amber-500/20">
                      <Camera className="w-3.5 h-3.5" />
                      <span>Photographic Integrity Audit</span>
                    </div>

                    <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white leading-tight">
                      Damage-Proof Condition Inspector
                    </h3>

                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Time-stamped photos recorded before and after rental sessions establish an immutable ledger. Zero disputes, zero false claims, and complete transparency for both borrower and owner.
                    </p>

                    <div className="space-y-2 pt-2">
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <span><strong>Pre-Existing Wear Protection:</strong> Borrowers are never blamed for old scratches or marks.</span>
                      </div>
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <span><strong>Time-Stamped Visual Ledger:</strong> Irrefutable proof captured directly inside the app.</span>
                      </div>
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <span><strong>Campus Admin Arbitration:</strong> 24-hour dispute settlement team protects honest students.</span>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </ScrollCard>

            {/* GIANT SCROLL CARD 4: Instant B-Money Payouts (Sliding from RIGHT on Scroll) */}
            <ScrollCard direction="right" className="mb-14">
              <div className="rounded-3xl p-6 sm:p-10 bg-white dark:bg-zinc-900/90 border border-zinc-200/90 dark:border-zinc-800 shadow-xl shadow-zinc-950/5 relative overflow-hidden group">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                  
                  {/* Content & Benefits (Left) */}
                  <div className="lg:col-span-6 order-2 lg:order-1 text-left space-y-4">
                    <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 text-xs font-black uppercase tracking-wider border border-purple-500/20">
                      <Wallet className="w-3.5 h-3.5" />
                      <span>Student Income Protocol</span>
                    </div>

                    <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white leading-tight">
                      Instant B-Money Payouts
                    </h3>

                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Earn passive income every semester from your idle calculators, lab coats, cycles, and project kits. Withdraw earnings directly to Google Pay, PhonePe, Paytm, or your bank account in 0.4 seconds.
                    </p>

                    <div className="space-y-2 pt-2">
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />
                        <span><strong>0.4s Instant Withdrawal:</strong> Direct IMPS settlement straight to your registered UPI ID.</span>
                      </div>
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />
                        <span><strong>Multi-App Compatibility:</strong> Works natively with Google Pay, PhonePe, Paytm & BHIM.</span>
                      </div>
                      <div className="flex items-start space-x-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />
                        <span><strong>Zero Hidden Deductions:</strong> Keep 100% of your listed daily rental earnings.</span>
                      </div>
                    </div>
                  </div>

                  {/* Visual Presentation (Right) */}
                  <div className="lg:col-span-6 order-1 lg:order-2 w-full">
                    <div className="h-64 sm:h-76 rounded-2xl bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 border border-zinc-800 p-5 relative overflow-hidden flex flex-col justify-between shadow-2xl">
                      <div className="absolute inset-0 bg-dark-grid opacity-30 pointer-events-none"></div>

                      {/* Push Notification Card */}
                      <div className="bg-zinc-900/95 border border-zinc-800 rounded-2xl p-4 relative z-10 shadow-xl animate-float-card">
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center space-x-2">
                            <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-white text-[10px] font-black">
                              ✓
                            </div>
                            <span className="text-xs font-bold text-zinc-200">Payout Credited Instantly</span>
                          </div>
                          <span className="text-[10px] text-zinc-500">Just now</span>
                        </div>
                        <p className="font-mono text-xl sm:text-2xl font-black text-emerald-400">+₹450.00 IMPS Payout</p>
                        <p className="text-[10px] text-zinc-400 mt-0.5">Direct to UPI: student@oksbi</p>
                      </div>

                      {/* Gateway App Indicators */}
                      <div className="relative z-10 flex items-center justify-between pt-2">
                        <div className="flex items-center space-x-1.5">
                          <span className="px-2 py-1 rounded-md bg-zinc-800 text-zinc-200 text-[10px] font-bold border border-zinc-700">Google Pay</span>
                          <span className="px-2 py-1 rounded-md bg-zinc-800 text-zinc-200 text-[10px] font-bold border border-zinc-700">PhonePe</span>
                          <span className="px-2 py-1 rounded-md bg-zinc-800 text-zinc-200 text-[10px] font-bold border border-zinc-700">Paytm</span>
                        </div>
                        <span className="text-xs text-emerald-400 font-bold flex items-center space-x-1">
                          <Zap className="w-3.5 h-3.5" />
                          <span>0.4s Instant</span>
                        </span>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </ScrollCard>

          </div>

          {/* CAMPUS GATEWAY CALLOUT (PUBLIC VISITOR FINAL CTA) */}
          <div className="max-w-6xl mx-auto px-4 sm:px-6 mb-20">
            <div className="p-8 sm:p-12 rounded-3xl bg-gradient-to-br from-zinc-950 via-zinc-900 to-black border border-emerald-500/40 text-white text-center relative overflow-hidden shadow-2xl">
              <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none"></div>
              
              <div className="relative z-10 max-w-2xl mx-auto space-y-4">
                <span className="text-xs font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 px-3.5 py-1.5 rounded-full border border-emerald-500/30 inline-block">
                  Closed University Network &bull; Verified Students Only
                </span>
                <h2 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                  Sign In to View & Rent Gear on Your Campus
                </h2>
                <p className="text-zinc-400 text-xs sm:text-sm leading-relaxed">
                  RentAxe protects university students with 100% refundable escrow and verified college ID cards. Log in with your campus account to browse your campus inventory and borrow from peers.
                </p>
                <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAuth && onOpenAuth('login')}
                    className="w-full sm:w-auto px-8 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs sm:text-sm rounded-full shadow-lg shadow-emerald-500/25 transition cursor-pointer"
                  >
                    Sign In to Campus Mesh
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth && onOpenAuth('register')}
                    className="w-full sm:w-auto px-8 py-3.5 bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs sm:text-sm rounded-full border border-zinc-700 transition cursor-pointer"
                  >
                    Create Student Account
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Item Detail Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200/90 dark:border-zinc-800 animate-scale-in text-slate-900 dark:text-zinc-100">
            <div className="relative aspect-16/9 bg-slate-100 dark:bg-zinc-800">
              <img
                src={selectedItem.images?.[0] || 'https://images.unsplash.com/photo-1584467735871-8e85353a8413?w=600&auto=format&fit=crop&q=80'}
                alt={selectedItem.title}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setSelectedItem(null)}
                className="absolute top-4 right-4 bg-slate-900/70 hover:bg-slate-900 text-white p-1.5 rounded-full backdrop-blur-xs transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="absolute bottom-4 left-4">
                <span className="bg-indigo-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md">
                  {selectedItem.category}
                </span>
              </div>
            </div>

            <div className="p-6">
              <div className="flex justify-between items-baseline mb-2">
                <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100">{selectedItem.title}</h2>
                <div className="text-right">
                  <span className="text-2xl font-black text-slate-900 dark:text-zinc-100">₹{selectedItem.rental_rate_per_day}</span>
                  <span className="text-xs text-slate-500 dark:text-zinc-400"> / day</span>
                </div>
              </div>

              <div className="flex items-center space-x-3 text-xs text-slate-600 dark:text-zinc-400 mb-4 pb-4 border-b border-slate-100 dark:border-zinc-800">
                <span>📍 {selectedItem.pickup_location}</span>
                <span>•</span>
                <span>⭐ {selectedItem.ratings?.average || 5.0} ({selectedItem.ratings?.total_reviews || 0} reviews)</span>
              </div>

              <div className="mb-4">
                <h4 className="text-xs font-bold text-slate-900 dark:text-zinc-100 uppercase tracking-wider mb-1">Description</h4>
                <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">{selectedItem.description}</p>
              </div>

              {/* Dynamic Specifications */}
              {selectedItem.specifications && Object.keys(selectedItem.specifications).length > 0 && (
                <div className="mb-4">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-zinc-100 uppercase tracking-wider mb-2">Item Specifications</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(selectedItem.specifications).map(([k, v]) => (
                      <div key={k} className="bg-slate-50 dark:bg-zinc-850 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs">
                        <span className="text-slate-400 dark:text-zinc-400 capitalize block text-[10px]">{k.replace('_', ' ')}</span>
                        <span className="font-semibold text-slate-800 dark:text-zinc-200">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Owner Info & Escrow Guarantee */}
              <div className="bg-gradient-to-r from-indigo-50/80 via-purple-50/50 to-indigo-50/80 dark:from-zinc-800/90 dark:via-zinc-850 dark:to-zinc-800/90 border border-indigo-200/80 dark:border-zinc-700 rounded-2xl p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white font-black flex items-center justify-center text-sm shadow-xs shrink-0">
                    {selectedItem.owner?.name?.charAt(0) || 'O'}
                  </div>
                  <div>
                    <div className="flex items-center space-x-1.5 flex-wrap">
                      <p className="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-400 tracking-wider">Item Owner</p>
                      {selectedItem.owner?.is_verified ? (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.2 rounded-full text-[9px] font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                          <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>CAMPUS ID VERIFIED</span>
                        </span>
                      ) : selectedItem.owner?.is_email_verified ? (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.2 rounded-full text-[9px] font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-700">
                          <CheckCircle2 className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                          <span>EMAIL VERIFIED</span>
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                      <p className="font-extrabold text-slate-900 dark:text-zinc-100 text-sm">{selectedItem.owner?.name || 'Campus Student'}</p>
                      {selectedItem.owner?.college_id && (
                        <span className="font-mono text-[10px] bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 px-1.5 py-0.2 rounded text-slate-600 dark:text-zinc-300 font-bold">
                          Reg: {selectedItem.owner.college_id}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      📍 {selectedItem.owner?.hostel_block || 'Campus Residence'} • <span className="text-amber-700 dark:text-amber-400 font-bold">★ {selectedItem.owner?.trust_score || 5.0} Trust</span>
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-black uppercase tracking-wider block">Refundable Escrow</span>
                  <span className="text-lg font-black text-emerald-800 dark:text-emerald-300">₹{selectedItem.security_deposit}</span>
                </div>
              </div>

              {/* Owner Action Buttons or Rent Button */}
              {user && (String(selectedItem.owner_id) === String(user._id) || String(selectedItem.owner?.id) === String(user._id)) ? (
                <div className="space-y-3">
                  <div className="p-3 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/60 rounded-xl flex items-center justify-between text-xs text-purple-900 dark:text-purple-200">
                    <span className="flex items-center space-x-1.5 font-bold">
                      <Tag className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                      <span>You are the registered owner of this listing</span>
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-200 dark:bg-purple-900/80 text-purple-800 dark:text-purple-200">
                      {selectedItem.availability_status}
                    </span>
                  </div>

                  <div className="flex gap-2.5">
                    <button
                      onClick={() => {
                        setEditingItem(selectedItem);
                        setSelectedItem(null);
                      }}
                      className="flex-1 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold text-xs shadow-md shadow-purple-600/20 btn-tactile flex items-center justify-center space-x-1.5 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit Listing & Rate</span>
                    </button>
                    <button
                      onClick={() => {
                        setDeletingItem(selectedItem);
                        setSelectedItem(null);
                      }}
                      className="py-3 px-4 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 rounded-xl font-bold text-xs btn-tactile flex items-center justify-center space-x-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setBookingItem(selectedItem);
                    setSelectedItem(null);
                  }}
                  disabled={selectedItem.availability_status !== 'AVAILABLE'}
                  className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-black text-xs shadow-lg shadow-emerald-600/25 btn-tactile cursor-pointer disabled:opacity-50 tracking-wide"
                >
                  Rent This Resource
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Booking Modal */}
      {bookingItem && (
        <BookingModal
          item={bookingItem}
          onClose={() => setBookingItem(null)}
          onOpenAuth={onOpenAuth}
          onSuccess={() => {
            fetchItems();
            fetchRecommendations();
          }}
        />
      )}

      {/* Owner Edit Listing Modal */}
      {editingItem && (
        <EditItemModal
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onUpdated={() => {
            fetchItems();
            fetchRecommendations();
          }}
        />
      )}

      {/* Owner Delete Listing Modal */}
      {deletingItem && (
        <DeleteItemModal
          item={deletingItem}
          onClose={() => setDeletingItem(null)}
          onDeleted={() => {
            fetchItems();
            fetchRecommendations();
          }}
        />
      )}

    </div>
  );
};

export default ExplorePage;
