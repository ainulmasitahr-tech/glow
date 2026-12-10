import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Search,
  ShoppingBag,
  X
} from "lucide-react";
import { SilkHeroCanvas } from "./components/SilkHeroCanvas.jsx";
import { TestimonialMarquee } from "./components/TestimonialMarquee.jsx";
import { CartDrawer } from "./components/CartDrawer.jsx";
import { BeforeAfterSlider } from "./components/BeforeAfterSlider.jsx";

async function apiFetch(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const { csrfToken, ...fetchOptions } = options;
  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
        ...fetchOptions.headers,
      },
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      if (response.ok) {
        throw new Error("The server returned an invalid response.");
      }

    }
    if (!response.ok) {
      const error = new Error(
        data?.error || "The request could not be completed.",
      );
      error.status = response.status;
      throw error;
    }
    return data;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("The request timed out. Please try again.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function getLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const HERO_SLIDES = [
  {
    kicker: "NEW SEASON, NEW LIGHT",
    title: "Meet your best skin.",
    subtitle: "Personalised plans and intelligent treatments for radiance that lasts beyond the appointment.",
    image: "/src/assets/images/glow_hero_banner.png",
    cta: "Book a consultation",
    target: "booking"
  },
  {
    kicker: "CLINICAL THERAPEUTICS",
    title: "Advanced Skin Therapeutics.",
    subtitle: "Precision facial protocols paired with botanical hydration serums and chronological skin progress tracking.",
    image: "/src/assets/images/editorial_skin_ritual_1795286353293.jpg",
    cta: "Explore treatments",
    target: "services"
  },
  {
    kicker: "CURATED APOTHECARY",
    title: "Calm Botanical Formulations.",
    subtitle: "Dermatologist-balanced cleansers and stabilized Vitamin C serums designed for gentle daily radiance.",
    image: "/src/assets/images/editorial_serum_collection_1795286353008.jpg",
    cta: "Explore shop",
    target: "shop"
  }
];
function GlowLogo({ light = false }) {
  return <span className="inline-flex items-center gap-2.5 select-none">
      <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path
    d="M19.5 6.8A9 9 0 1 0 22 14.5h-6.5"
    stroke={light ? "#ffffff" : "#f3b7c4"}
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
        <path
    d="M19.5 14.5v5.5a3 3 0 0 0 2.5 2.5"
    stroke={light ? "#ffffff" : "#f3b7c4"}
    strokeWidth="1.4"
    strokeLinecap="round"
  />
      </svg>
      <span
    className={`font-serif-display text-[30px] font-light leading-none tracking-[-0.04em] ${light ? "text-white" : "text-[#111615]"}`}
  >
        glow
      </span>
    </span>;
}
function App() {
  const [clientPage, setClientPage] = useState("welcome");
  const [slideIdx, setSlideIdx] = useState(0);
  const [serviceCat, setServiceCat] = useState("All");
  const [serviceQuery, setServiceQuery] = useState("");
  const [shopCat, setShopCat] = useState("All");
  const [shopQuery, setShopQuery] = useState("");
  const [bagOpen, setBagOpen] = useState(false);
  const [bagItems, setBagItems] = useState([]);
  const [treatments, setTreatments] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [skinLogs, setSkinLogs] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [accountReady, setAccountReady] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [bookingService, setBookingService] = useState("");
  const [bookingDate, setBookingDate] = useState(
    () => getLocalDateString(),
  );
  const [selectedSlot, setSelectedSlot] = useState("11:00 AM");
  const [bookingNotes, setBookingNotes] = useState("");
  const [bookings, setBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [cancelTargetId, setCancelTargetId] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const toastTimerRef = useRef(null);
  const showToast = (msg) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMsg(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg((prev) => prev === msg ? null : prev);
      toastTimerRef.current = null;
    }, 3200);
  };
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);
  const loadAccount = async () => {
    try {
      const data = await apiFetch("/api/account");
      setCurrentUser(data.user || null);
      setBookings(data.bookings || []);
      setOrders(data.orders || []);
      setSkinLogs(data.skinLogs || []);
      setCsrfToken(data.csrfToken || "");
      setAuthError("");
    } catch (error) {
      if (error.status === 401) {
        setCurrentUser(null);
        setBookings([]);
        setOrders([]);
        setSkinLogs([]);
        setAuthMode("login");
      } else {
        showToast(error.message || "Unable to load your account.");
      }
    } finally {
      setAccountReady(true);
    }
  };
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiFetch("/api/bootstrap");
        if (!active || !data?.mysqlConnected) return;
        setCsrfToken(data.csrfToken || "");
        if (Array.isArray(data.treatments)) {
          setTreatments(data.treatments);
          setBookingService(data.treatments[0]?.name || "");
        }
        if (Array.isArray(data.products)) setProducts(data.products);
        if (Array.isArray(data.reviews)) setReviews(data.reviews);
        if (Array.isArray(data.bookings)) setBookings(data.bookings);
        if (Array.isArray(data.orders)) setOrders(data.orders);
        if (Array.isArray(data.skinLogs)) setSkinLogs(data.skinLogs);
        await loadAccount();
      } catch {
        if (active) {
          showToast("Unable to load the local beauty database.");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  const handleUnauthorized = (error) => {
    if (error.status !== 401) return false;
    setCurrentUser(null);
    setBookings([]);
    setOrders([]);
    setSkinLogs([]);
    setAuthMode("login");
    setAuthError("Please sign in to continue.");
    setAccountReady(true);
    setClientPage("account");
    showToast("Please sign in to continue.");
    return true;
  };
  const handleAuthInput = (event) => {
    const { name, value } = event.target;
    setAuthForm((prev) => ({ ...prev, [name]: value }));
  };
  const handleAuthSubmit = async (event) => {
    event.preventDefault();
    if (
      authMode === "register" &&
      (!passwordChecks.len ||
        !passwordChecks.upper ||
        !passwordChecks.lower ||
        !passwordChecks.digit ||
        !passwordChecks.match)
    ) {
      setAuthError(
        "Please meet all password requirements and confirm your password.",
      );
      return;
    }
    setAuthLoading(true);
    setAuthError("");
    try {
      const endpoint =
        authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const body =
        authMode === "register"
          ? {
              name: authForm.name,
              username: authForm.username,
              email: authForm.email,
              password: authForm.password,
              confirmPassword: authForm.confirmPassword,
            }
          : {
              email: authForm.email,
              password: authForm.password,
            };
      const data = await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
        csrfToken,
      });
      setCsrfToken(data.csrfToken || "");
      setCurrentUser(data.user || null);
      setAuthForm({
        name: "",
        username: "",
        email: "",
        password: "",
        confirmPassword: "",
      });
      await loadAccount();
      showToast(
        authMode === "register"
          ? "Your GlowCare account is ready."
          : "Welcome back to GlowCare.",
      );
    } catch (error) {
      setAuthError(error.message || "Authentication failed.");
    } finally {
      setAuthLoading(false);
    }
  };
  const handleLogout = async () => {
    try {
      await apiFetch("/api/auth/logout", {
        method: "POST",
        csrfToken,
      });
      setCurrentUser(null);
      setBookings([]);
      setOrders([]);
      setSkinLogs([]);
      setAuthMode("login");
      setAuthError("");
      const csrfData = await apiFetch("/api/auth/csrf");
      setCsrfToken(csrfData.csrfToken || "");
      showToast("You have been signed out.");
    } catch (error) {
      showToast(error.message || "Unable to sign out.");
    }
  };
  useEffect(() => {
    if (clientPage !== "home") {
      return;
    }
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [clientPage]);
  const bagCount = useMemo(
    () => bagItems.reduce((sum, item) => sum + item.qty, 0),
    [bagItems]
  );
  const filteredServices = useMemo(() => {
    return treatments.filter((t) => {
      const catOk = serviceCat === "All" || t.category === serviceCat;
      const q = serviceQuery.trim().toLowerCase();
      const qOk = !q || t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [treatments, serviceCat, serviceQuery]);
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const catOk = shopCat === "All" || p.category === shopCat;
      const q = shopQuery.trim().toLowerCase();
      const qOk = !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [products, shopCat, shopQuery]);
  const addToBag = (product) => {
    setBagItems((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map(
          (i) => i.id === product.id ? { ...i, qty: Math.min(i.stock, i.qty + 1) } : i
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: product.price,
          stock: product.stock,
          qty: 1,
          image: product.image
        }
      ];
    });
    setBagOpen(true);
    showToast(`${product.name} added to bag.`);
  };
  const updateBagQty = (id, delta) => {
    setBagItems(
      (prev) => prev.map(
        (i) => i.id === id ? { ...i, qty: Math.min(i.stock, i.qty + delta) } : i
      ).filter((i) => i.qty > 0)
    );
  };
  const removeBagItem = (id) => {
    setBagItems((prev) => prev.filter((i) => i.id !== id));
  };
  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    const matched = treatments.find((t) => t.name === bookingService) || treatments[0];
    if (!matched) {
      showToast("No treatments are available from the local beauty database.");
      return;
    }
    const cleanNotes = bookingNotes.trim();
    try {
      const data = await apiFetch("/api/bookings", {
        method: "POST",
        csrfToken,
        body: JSON.stringify({
          serviceName: matched.name,
          date: bookingDate,
          timeSlot: selectedSlot,
          notes: cleanNotes
        })
      });
      if (data?.booking) {
        setBookings((prev) => [data.booking, ...prev]);
        setBookingNotes("");
        showToast(`Reserved ${matched.name} for ${bookingDate} at ${selectedSlot}.`);
        setClientPage("account");
      }
    } catch (error) {
      if (handleUnauthorized(error)) return;
      showToast(error.message || "Connection error saving booking.");
    }
  };
  const handleUpdateBookingStatus = async (id, nextStatus) => {
    try {
      await apiFetch(`/api/bookings/${id}/status`, {
        method: "PATCH",
        csrfToken,
        body: JSON.stringify({ status: nextStatus })
      });
      setBookings(
        (prev) => prev.map((row) => row.id === id ? { ...row, status: nextStatus } : row)
      );
    } catch (error) {
      if (handleUnauthorized(error)) return;
      showToast(error.message || "Connection error updating appointment.");
    }
  };
  const handleCheckoutBag = async () => {
    if (bagItems.length === 0) return;
    try {
      const data = await apiFetch("/api/checkout", {
        method: "POST",
        csrfToken,
        body: JSON.stringify({
          items: bagItems.map((i) => ({ id: i.id, qty: i.qty }))
        })
      });
      if (data?.order) {
        setOrders((prev) => [data.order, ...prev]);
        setProducts(
          (prev) => prev.map((p) => {
            const purchased = bagItems.find((b) => b.id === p.id);
            return purchased ? { ...p, stock: Math.max(0, p.stock - purchased.qty) } : p;
          })
        );
        setBagOpen(false);
        setBagItems([]);
        showToast(`Order #${data.order.id} saved to MySQL.`);
      }
    } catch (error) {
      if (handleUnauthorized(error)) return;
      showToast(error.message || "Connection error during checkout.");
    }
  };
  const handleSubmitReview = async (payload) => {
    try {
      const data = await apiFetch("/api/reviews", {
        method: "POST",
        csrfToken,
        body: JSON.stringify({
          rating: payload.rating,
          text: payload.text,
          itemTitle: payload.itemTitle
        })
      });
      if (data?.review) {
        setReviews((prev) => [data.review, ...prev]);
        showToast("Reflection published to client marquee.");
        return true;
      }
    } catch (error) {
      if (handleUnauthorized(error)) return false;
      showToast(error.message || "Connection error publishing review.");
    }
    return false;
  };
  const passwordChecks = {
    len: authForm.password.length >= 8 && authForm.password.length <= 128,
    upper: /[A-Z]/.test(authForm.password),
    lower: /[a-z]/.test(authForm.password),
    digit: /\d/.test(authForm.password),
    match:
      authForm.confirmPassword.length > 0 &&
      authForm.password === authForm.confirmPassword,
  };
  return <div className="min-h-screen flex flex-col bg-[#f5f3ee] text-[#111615]">
      <main className="flex-1">
                <div>
                  
                  {clientPage === "welcome" ? <SilkHeroCanvas
    heroImageUrl="/src/assets/images/glow_hero_banner.png"
    onLatched={() => setClientPage("home")}
  /> : <>
                      
                      <div className="px-6 md:px-10 py-4 bg-[#f5f3ee] border-b border-[#e4dfd6] flex flex-wrap items-center justify-between gap-4">
                        <button
    type="button"
    onClick={() => setClientPage("welcome")}
    className="cursor-pointer"
  >
                          <GlowLogo />
                        </button>

                        <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#585b56]">
                          {[
    ["home", "Home"],
    ["services", "Treatments"],
    ["shop", "Product"],
    ["journal", "Skin Journal"],
    ["account", "Account"]
  ].map(([id, label]) => <button
    key={id}
    type="button"
    onClick={() => setClientPage(id)}
    className={`pb-1 border-b-2 transition-colors cursor-pointer ${clientPage === id ? "text-[#111615] border-[#67d5c4]" : "border-transparent hover:text-[#111615]"}`}
  >
                              {label}
                            </button>)}
                        </div>

                        <div className="flex items-center gap-2.5">
                          <button
    type="button"
    onClick={() => setBagOpen(true)}
    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-full bg-white border border-[#e4dfd6] hover:border-[#0b4a41] cursor-pointer"
  >
                            <ShoppingBag className="w-3.5 h-3.5 text-[#0b4a41]" />
                            <span className="tabular-nums">Bag ({bagCount})</span>
                          </button>
                        </div>
                      </div>

                      
                      {clientPage === "home" && <div>
                          <section className="relative min-h-[520px] md:min-h-[580px] flex items-end overflow-hidden bg-[#171512]">
                            {HERO_SLIDES.map((slide, idx) => <div
    key={slide.title}
    className={`absolute inset-0 transition-opacity duration-700 ${idx === slideIdx ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
  >
                                <img
    src={slide.image}
    alt={slide.title}
    className="w-full h-full object-cover object-center"
    referrerPolicy="no-referrer"
  />
                                <div className="absolute inset-0 bg-gradient-to-r from-[#111615]/80 via-[#111615]/40 to-[#111615]/15" />

                                <div className="relative z-10 h-full max-w-[1200px] mx-auto px-8 md:px-14 pb-12 pt-16 flex flex-col justify-end">
                                  <div className="max-w-xl">
                                    <div className="flex items-center gap-3 text-[10px] tracking-[0.22em] uppercase text-[#67d5c4] font-bold mb-3">
                                      <span className="inline-block w-6 h-px bg-[#67d5c4]" />
                                      <span>{slide.kicker}</span>
                                    </div>
                                    <h2 className="font-serif-display text-5xl md:text-[64px] font-light text-white leading-[0.95] mb-4">
                                      {slide.title}
                                    </h2>
                                    <p className="text-sm text-white/85 max-w-md leading-relaxed mb-7">
                                      {slide.subtitle}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-4">
                                      <button
    type="button"
    onClick={() => setClientPage(slide.target)}
    className="px-6 py-2.5 rounded-full bg-[#67d5c4] text-[#111615] text-xs font-semibold hover:bg-white transition-colors cursor-pointer"
  >
                                        {slide.cta} &rarr;
                                      </button>
                                      <button
    type="button"
    onClick={() => setClientPage("services")}
    className="text-xs font-medium text-white border-b border-white/40 pb-1 hover:border-[#f3b7c4] cursor-pointer"
  >
                                        View all 8 treatments
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>)}

                            
                            <div className="relative z-20 w-full max-w-[1200px] mx-auto px-8 md:px-14 pb-5 flex items-center justify-between pointer-events-none">
                              <div className="flex items-center gap-2 pointer-events-auto">
                                {HERO_SLIDES.map((s, idx) => <button
    key={s.title}
    type="button"
    onClick={() => setSlideIdx(idx)}
    aria-label={`Slide ${idx + 1}`}
    className={`h-2 rounded-full transition-all cursor-pointer ${idx === slideIdx ? "w-7 bg-[#67d5c4]" : "w-2 bg-white/45"}`}
  />)}
                              </div>
                              <div className="flex items-center gap-2 pointer-events-auto">
                                <button
    type="button"
    onClick={() => setSlideIdx(
      (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
    )}
    aria-label="Previous slide"
    className="w-8 h-8 rounded-full bg-[#111615]/55 text-white flex items-center justify-center hover:bg-[#111615] cursor-pointer"
  >
                                  <ChevronLeft className="w-4 h-4" />
                                </button>
                                <button
    type="button"
    onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
    aria-label="Next slide"
    className="w-8 h-8 rounded-full bg-[#111615]/55 text-white flex items-center justify-center hover:bg-[#111615] cursor-pointer"
  >
                                  <ChevronRight className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </section>

                          
                          <section className="px-8 md:px-14 py-14 bg-[#f5f3ee]">
                            <div className="max-w-[1200px] mx-auto">
                              <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                                <div>
                                  <div className="text-[11px] uppercase tracking-[0.18em] text-[#0b4a41] font-bold mb-1.5">
                                    02 / Signature Rituals
                                  </div>
                                  <h3 className="font-serif-display text-4xl text-[#111615] font-light">
                                    Curated Treatments
                                  </h3>
                                </div>
                                <button
    type="button"
    onClick={() => setClientPage("services")}
    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b4a41] hover:underline cursor-pointer"
  >
                                  <span>Explore all 8 rituals</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="grid md:grid-cols-3 gap-6">
                                {treatments.slice(0, 3).map((t) => <article
    key={t.id}
    className="bg-white border border-[#e4dfd6] rounded-2xl overflow-hidden flex flex-col justify-between group"
  >
                                    <div className="aspect-[4/3] overflow-hidden bg-[#ece8df]">
                                      <img
    src={t.image}
    alt={t.name}
    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
    referrerPolicy="no-referrer"
  />
                                    </div>
                                    <div className="p-6 flex-1 flex flex-col justify-between">
                                      <div>
                                        <div className="flex items-center justify-between text-[11px] text-[#0b4a41] font-semibold uppercase tracking-[0.12em] mb-1.5">
                                          <span>{t.category}</span>
                                          <span className="tabular-nums">{t.durationMin} min</span>
                                        </div>
                                        <h4 className="font-serif-display text-2xl text-[#111615] mb-2">
                                          {t.name}
                                        </h4>
                                        <p className="text-xs text-[#585b56] leading-relaxed mb-4">
                                          {t.description}
                                        </p>
                                      </div>
                                      <div className="pt-4 border-t border-[#e4dfd6] flex items-center justify-between">
                                        <span className="text-sm font-bold text-[#0b4a41] tabular-nums">
                                          RM {t.price.toFixed(2)}
                                        </span>
                                        <button
    type="button"
    onClick={() => {
      setBookingService(t.name);
      setClientPage("booking");
    }}
    className="px-4 py-1.5 rounded-full bg-[#0b4a41] text-white text-xs font-semibold hover:bg-[#111615] transition-colors cursor-pointer"
  >
                                          Reserve
                                        </button>
                                      </div>
                                    </div>
                                  </article>)}
                              </div>
                            </div>
                          </section>

                          
                          <section className="px-8 md:px-14 py-12 bg-white border-t border-[#e4dfd6]">
                            <div className="max-w-[1200px] mx-auto">
                              <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                                <div>
                                  <div className="text-[11px] uppercase tracking-[0.18em] text-[#0b4a41] font-bold mb-1.5">
                                    03 / Homecare Apothecary
                                  </div>
                                  <h3 className="font-serif-display text-4xl text-[#111615] font-light">
                                    Studio Formulations
                                  </h3>
                                </div>
                                <button
    type="button"
    onClick={() => setClientPage("shop")}
    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b4a41] hover:underline cursor-pointer"
  >
                                  <span>Browse all 7 formulas</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="grid md:grid-cols-3 gap-6">
                                {products.slice(2, 5).map((p) => <article
    key={p.id}
    className="bg-[#f5f3ee] border border-[#e4dfd6] rounded-2xl overflow-hidden flex flex-col justify-between"
  >
                                    <div className="aspect-[4/3] overflow-hidden bg-white">
                                      <img
    src={p.image}
    alt={p.name}
    className="w-full h-full object-cover"
    referrerPolicy="no-referrer"
  />
                                    </div>
                                    <div className="p-5 flex-1 flex flex-col justify-between">
                                      <div>
                                        <div className="text-[11px] text-[#0b4a41] font-semibold uppercase tracking-[0.12em] mb-1">
                                          {p.category}
                                        </div>
                                        <h4 className="font-serif-display text-2xl text-[#111615] mb-1.5">
                                          {p.name}
                                        </h4>
                                        <p className="text-xs text-[#585b56] leading-relaxed mb-4">
                                          {p.description}
                                        </p>
                                      </div>
                                      <div className="pt-3 border-t border-[#e4dfd6] flex items-center justify-between">
                                        <span className="text-sm font-bold text-[#0b4a41] tabular-nums">
                                          RM {p.price.toFixed(2)}
                                        </span>
                                        <button
    type="button"
    onClick={() => addToBag(p)}
    className="px-4 py-1.5 rounded-full bg-white border border-[#0b4a41] text-[#0b4a41] text-xs font-semibold hover:bg-[#0b4a41] hover:text-white transition-colors cursor-pointer"
  >
                                          Add to Bag
                                        </button>
                                      </div>
                                    </div>
                                  </article>)}
                              </div>
                            </div>
                          </section>

                          
                          <TestimonialMarquee
    reviews={reviews}
    selectableItems={[
      ...treatments.map((t) => t.name),
      ...products.map((p) => p.name)
    ]}
    onSubmitReview={handleSubmitReview}
  />
                        </div>}

                      
                      {clientPage === "services" && <div className="p-8 md:p-12">
                          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                            <div>
                              <div className="text-[11px] uppercase tracking-[0.18em] text-[#0b4a41] font-bold mb-1">
                                Clinical &amp; Holistic Menu
                              </div>
                              <h2 className="font-serif-display text-4xl text-[#111615] font-light">
                                All 8 Signature Treatments
                              </h2>
                            </div>
                            <div className="relative w-full sm:w-64">
                              <Search className="w-3.5 h-3.5 text-[#868983] absolute left-3.5 top-1/2 -translate-y-1/2" />
                              <input
    type="text"
    value={serviceQuery}
    onChange={(e) => setServiceQuery(e.target.value)}
    placeholder="Search treatments..."
    className="w-full pl-9 pr-3.5 py-2 text-xs bg-white border border-[#e4dfd6] rounded-full"
  />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 mb-8">
                            {[
    "All",
    "Facial Therapeutics",
    "Sculpting & Contour",
    "Holistic Spa",
    "Advanced Aesthetics",
    "Scalp & Hair",
    "Artistry & Events"
  ].map((cat) => <button
    key={cat}
    type="button"
    onClick={() => setServiceCat(cat)}
    className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${serviceCat === cat ? "bg-[#0b4a41] border-[#0b4a41] text-white" : "bg-white border-[#e4dfd6] text-[#585b56] hover:border-[#0b4a41]"}`}
  >
                                {cat}
                              </button>)}
                          </div>

                          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredServices.map((t) => <article
    key={t.id}
    className="bg-white border border-[#e4dfd6] rounded-2xl overflow-hidden flex flex-col justify-between"
  >
                                <div className="aspect-[16/10] overflow-hidden bg-[#ece8df]">
                                  <img
    src={t.image}
    alt={t.name}
    className="w-full h-full object-cover"
    referrerPolicy="no-referrer"
  />
                                </div>
                                <div className="p-6 flex-1 flex flex-col justify-between">
                                  <div>
                                    <div className="flex items-center justify-between text-[11px] text-[#0b4a41] font-semibold mb-1.5">
                                      <span>{t.category}</span>
                                      <span className="tabular-nums">
                                        ★ {t.rating} · {t.durationMin}m
                                      </span>
                                    </div>
                                    <h3 className="font-serif-display text-2xl text-[#111615] mb-2">
                                      {t.name}
                                    </h3>
                                    <p className="text-xs text-[#585b56] leading-relaxed mb-3">
                                      {t.description}
                                    </p>
                                    <ul className="space-y-1 mb-5">
                                      {t.benefits.map((b) => <li key={b} className="text-[11px] text-[#585b56] flex items-center gap-1.5">
                                          <Check className="w-3 h-3 text-[#0b4a41] shrink-0" />
                                          <span>{b}</span>
                                        </li>)}
                                    </ul>
                                  </div>

                                  <div className="pt-4 border-t border-[#e4dfd6] flex items-center justify-between">
                                    <span className="text-sm font-bold text-[#0b4a41] tabular-nums">
                                      RM {t.price.toFixed(2)}
                                    </span>
                                    <button
    type="button"
    onClick={() => {
      setBookingService(t.name);
      setClientPage("booking");
    }}
    className="px-4 py-1.5 rounded-full bg-[#0b4a41] text-white text-xs font-semibold hover:bg-[#111615] cursor-pointer"
  >
                                      Reserve Visit
                                    </button>
                                  </div>
                                </div>
                              </article>)}
                          </div>
                        </div>}

                      
                      {clientPage === "shop" && <div className="p-8 md:p-12">
                          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                            <div>
                              <div className="text-[11px] uppercase tracking-[0.18em] text-[#0b4a41] font-bold mb-1">
                                Dermatologist Formulations
                              </div>
                              <h2 className="font-serif-display text-4xl text-[#111615] font-light">
                                GlowCare Apothecary (7 Formulas)
                              </h2>
                            </div>
                            <div className="relative w-full sm:w-64">
                              <Search className="w-3.5 h-3.5 text-[#868983] absolute left-3.5 top-1/2 -translate-y-1/2" />
                              <input
    type="text"
    value={shopQuery}
    onChange={(e) => setShopQuery(e.target.value)}
    placeholder="Search skincare..."
    className="w-full pl-9 pr-3.5 py-2 text-xs bg-white border border-[#e4dfd6] rounded-full"
  />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 mb-8">
                            {["All", "Cleansers", "Serums & Elixirs", "Moisturizers", "Mists & Toners"].map(
    (cat) => <button
      key={cat}
      type="button"
      onClick={() => setShopCat(cat)}
      className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${shopCat === cat ? "bg-[#0b4a41] border-[#0b4a41] text-white" : "bg-white border-[#e4dfd6] text-[#585b56] hover:border-[#0b4a41]"}`}
    >
                                  {cat}
                                </button>
  )}
                          </div>

                          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredProducts.map((p) => <article
    key={p.id}
    className="bg-white border border-[#e4dfd6] rounded-2xl overflow-hidden flex flex-col justify-between"
  >
                                <div className="aspect-[4/3] overflow-hidden bg-[#f5f3ee]">
                                  <img
    src={p.image}
    alt={p.name}
    className="w-full h-full object-cover"
    referrerPolicy="no-referrer"
  />
                                </div>
                                <div className="p-6 flex-1 flex flex-col justify-between">
                                  <div>
                                    <div className="flex items-center justify-between text-[11px] text-[#0b4a41] font-semibold mb-1.5">
                                      <span>{p.category}</span>
                                      <span className="tabular-nums text-[#868983]">
                                        {p.stock} in stock
                                      </span>
                                    </div>
                                    <h3 className="font-serif-display text-2xl text-[#111615] mb-2">
                                      {p.name}
                                    </h3>
                                    <p className="text-xs text-[#585b56] leading-relaxed mb-3">
                                      {p.description}
                                    </p>
                                    <ul className="space-y-1 mb-5">
                                      {p.benefits.map((b) => <li key={b} className="text-[11px] text-[#585b56] flex items-center gap-1.5">
                                          <Check className="w-3 h-3 text-[#0b4a41] shrink-0" />
                                          <span>{b}</span>
                                        </li>)}
                                    </ul>
                                  </div>

                                  <div className="pt-4 border-t border-[#e4dfd6] flex items-center justify-between">
                                    <span className="text-sm font-bold text-[#0b4a41] tabular-nums">
                                      RM {p.price.toFixed(2)}
                                    </span>
                                    <button
    type="button"
    onClick={() => addToBag(p)}
    className="px-4 py-1.5 rounded-full bg-[#0b4a41] text-white text-xs font-semibold hover:bg-[#111615] cursor-pointer"
  >
                                      Add to Bag
                                    </button>
                                  </div>
                                </div>
                              </article>)}
                          </div>
                        </div>}

                      
                      {clientPage === "journal" && <div className="p-8 md:p-12">
                          <div className="max-w-3xl mb-8">
                            <div className="text-[11px] uppercase tracking-[0.18em] text-[#0b4a41] font-bold mb-1">
                              Clinical Skin Tracking
                            </div>
                            <h2 className="font-serif-display text-4xl text-[#111615] font-light mb-2">
                              Skin Progress Journal
                            </h2>
                            <p className="text-xs text-[#585b56]">
                              Drag the comparison slider to review hydration clarity and calm skin barrier progression across sessions.
                            </p>
                          </div>

                          <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 items-start">
                            <div className="bg-white border border-[#e4dfd6] rounded-2xl p-6">
                              <div className="flex items-center justify-between mb-4">
                                <div>
                                  <h3 className="font-serif-display text-2xl text-[#111615]">
                                    Week 1 vs. Week 6 — The Glow Facial Protocol
                                  </h3>
                                  <p className="text-xs text-[#868983]">
                                    Logged by Senior Aesthetician Mei · Follow-up: 2026-06-22
                                  </p>
                                </div>
                              </div>
                              <BeforeAfterSlider
    beforeSrc="/src/assets/images/clinic_consultation_portrait_1795286353396.jpg"
    afterSrc="/src/assets/images/treatment_glow_facial_1796873989333.jpg"
    title="Glow Facial Protocol"
  />
                            </div>

                            <div className="space-y-4">
                              {skinLogs.map((entry) => <div
    key={entry.id || entry.date}
    className="bg-white border border-[#e4dfd6] rounded-2xl p-5"
  >
                                  <div className="text-[11px] font-bold text-[#0b4a41] tabular-nums mb-1">
                                    {entry.date}
                                  </div>
                                  <h4 className="font-serif-display text-xl text-[#111615] mb-2">
                                    {entry.title}
                                  </h4>
                                  <p className="text-xs text-[#585b56] leading-relaxed mb-3">
                                    {entry.notes}
                                  </p>
                                  <div className="bg-[#f5f3ee] rounded-lg px-3.5 py-2.5 text-[11px] text-[#0b4a41]">
                                    <strong>Homecare Recommendation:</strong> {entry.rec}
                                  </div>
                                </div>)}
                            </div>
                          </div>
                        </div>}

                      
                      {clientPage === "booking" && <div className="p-8 md:p-12 max-w-2xl mx-auto">
                          <div className="mb-6">
                            <div className="text-[11px] uppercase tracking-[0.18em] text-[#0b4a41] font-bold mb-1">
                              Appointment Concierge
                            </div>
                            <h2 className="font-serif-display text-4xl text-[#111615] font-light">
                              Reserve Your Session
                            </h2>
                          </div>

                          <form
    onSubmit={handleConfirmBooking}
    className="bg-white border border-[#e4dfd6] rounded-2xl p-6 space-y-5"
  >
                            <div>
                              <label className="block text-xs font-semibold text-[#111615] mb-1.5">
                                Select Treatment
                              </label>
                              <select
    value={bookingService}
    onChange={(e) => setBookingService(e.target.value)}
    className="w-full px-3.5 py-2.5 text-xs bg-[#f5f3ee] border border-[#e4dfd6] rounded-lg"
  >
                                {treatments.map((t) => <option key={t.id} value={t.name}>
                                    {t.name} ({t.durationMin} min · RM {t.price.toFixed(2)})
                                  </option>)}
                              </select>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-[#111615] mb-1.5">
                                Preferred Date (Future Window)
                              </label>
                              <input
    type="date"
    value={bookingDate}
    onChange={(e) => setBookingDate(e.target.value)}
    className="w-full px-3.5 py-2.5 text-xs bg-[#f5f3ee] border border-[#e4dfd6] rounded-lg"
    required
  />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-[#111615] mb-2">
                                Time Slot (Live Slot Locking)
                              </label>
                              <div className="grid grid-cols-3 gap-2">
                                {[
    { slot: "10:00 AM", taken: false },
    { slot: "11:00 AM", taken: false },
    { slot: "12:30 PM", taken: true },
    { slot: "02:00 PM", taken: false },
    { slot: "04:00 PM", taken: false },
    { slot: "05:30 PM", taken: false }
  ].map(({ slot, taken }) => <button
    key={slot}
    type="button"
    disabled={taken}
    onClick={() => setSelectedSlot(slot)}
    className={`py-2 text-xs rounded-lg border transition-colors ${taken ? "bg-[#f5f3ee] border-[#e4dfd6] text-[#a3a6a0] line-through cursor-not-allowed" : selectedSlot === slot ? "bg-[#0b4a41] border-[#0b4a41] text-white font-semibold cursor-pointer" : "bg-white border-[#e4dfd6] text-[#111615] hover:border-[#0b4a41] cursor-pointer"}`}
  >
                                    {taken ? `${slot} (Booked)` : slot}
                                  </button>)}
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-[#111615] mb-1.5">
                                Skin Sensitivity or Aesthetician Notes
                              </label>
                              <textarea
    rows={2}
    value={bookingNotes}
    onChange={(e) => setBookingNotes(e.target.value)}
    placeholder="Optional: mention pregnancy, retinoid use, or preferred pressure..."
    className="w-full px-3.5 py-2.5 text-xs bg-[#f5f3ee] border border-[#e4dfd6] rounded-lg"
  />
                            </div>

                            <button
    type="submit"
    className="w-full py-3 rounded-full bg-[#0b4a41] text-white text-xs font-semibold hover:bg-[#111615] transition-colors cursor-pointer"
  >
                              Confirm Reservation &rarr;
                            </button>
                          </form>
                        </div>}

                      
                      {clientPage === "account" && <div className="p-8 md:p-12">
                          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                            <div>
                              <div className="text-[11px] uppercase tracking-[0.18em] text-[#0b4a41] font-bold mb-1">
                                Member Profile &amp; Security
                              </div>
                              <h2 className="font-serif-display text-4xl text-[#111615] font-light">
                                Welcome, {currentUser?.name || "Guest"}
                              </h2>
                              {currentUser && <p className="text-xs text-[#585b56] mt-1">
                                  {currentUser.email} · {currentUser.role}
                                </p>}
                            </div>
                            {currentUser && <button
    type="button"
    onClick={handleLogout}
    className="px-4 py-2 rounded-full border border-[#e4dfd6] text-xs font-semibold text-[#0b4a41] hover:border-[#0b4a41] cursor-pointer"
  >
                                Sign Out
                              </button>}
                          </div>

                          <div className="grid gap-8">
                            <div className="bg-white border border-[#e4dfd6] rounded-2xl p-6">
                              {!accountReady ? <p className="text-xs text-[#585b56]">Loading your account...</p> : currentUser ? <>
                                  <h3 className="font-serif-display text-2xl text-[#111615] mb-4">
                                    Your Appointments
                                  </h3>
                                  <div className="divide-y divide-[#e4dfd6]">
                                    {bookings.map((b) => <div
    key={b.id}
    className="py-4 flex flex-wrap items-center justify-between gap-4"
  >
                                        <div>
                                          <div className="text-sm font-semibold text-[#111615]">
                                            {b.serviceName}
                                          </div>
                                          <div className="text-xs text-[#585b56] tabular-nums">
                                            {b.date} · {b.timeSlot} · RM {b.price.toFixed(2)}
                                          </div>
                                          <div className="text-[11px] text-[#868983] mt-0.5">
                                            Note: {b.notes}
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-2.5">
                                          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#e7f6f3] text-[#0b4a41]">
                                            {b.status}
                                          </span>
                                          {b.status !== "Cancelled" && b.status !== "Completed" && <button
    type="button"
    onClick={() => setCancelTargetId(b.id)}
    className="text-xs text-[#a43545] hover:underline font-medium cursor-pointer"
  >
                                              Cancel
                                            </button>}
                                        </div>
                                      </div>)}
                                  </div>
                                </> : <>
                                  <div className="flex items-center justify-between gap-4 mb-5">
                                    <h3 className="font-serif-display text-2xl text-[#111615]">
                                      {authMode === "register" ? "Create Your Account" : "Sign In"}
                                    </h3>
                                    <button
    type="button"
    onClick={() => {
      setAuthMode((mode) => mode === "login" ? "register" : "login");
      setAuthError("");
    }}
    className="text-xs font-semibold text-[#0b4a41] hover:underline cursor-pointer"
  >
                                      {authMode === "register" ? "Use existing account" : "Create account"}
                                    </button>
                                  </div>
                                  <form onSubmit={handleAuthSubmit} className="space-y-4">
                                    {authMode === "register" && <>
                                        <div>
                                          <label className="block text-xs font-semibold text-[#111615] mb-1.5">
                                            Full Name
                                          </label>
                                          <input
    name="name"
    value={authForm.name}
    onChange={handleAuthInput}
    autoComplete="name"
    required
    className="w-full px-3.5 py-2.5 text-xs bg-[#f5f3ee] border border-[#e4dfd6] rounded-lg"
  />
                                        </div>
                                        <div>
                                          <label className="block text-xs font-semibold text-[#111615] mb-1.5">
                                            Username
                                          </label>
                                          <input
    name="username"
    value={authForm.username}
    onChange={handleAuthInput}
    autoComplete="username"
    required
    className="w-full px-3.5 py-2.5 text-xs bg-[#f5f3ee] border border-[#e4dfd6] rounded-lg"
  />
                                        </div>
                                      </>}
                                    <div>
                                      <label className="block text-xs font-semibold text-[#111615] mb-1.5">
                                        Email
                                      </label>
                                      <input
    name="email"
    type="email"
    value={authForm.email}
    onChange={handleAuthInput}
    autoComplete="email"
    required
    className="w-full px-3.5 py-2.5 text-xs bg-[#f5f3ee] border border-[#e4dfd6] rounded-lg"
  />
                                    </div>
                                    <div>
                                      <label className="block text-xs font-semibold text-[#111615] mb-1.5">
                                        Password
                                      </label>
                                      <input
    name="password"
    type="password"
    value={authForm.password}
    onChange={handleAuthInput}
    autoComplete={authMode === "register" ? "new-password" : "current-password"}
    required
    className="w-full px-3.5 py-2.5 text-xs bg-[#f5f3ee] border border-[#e4dfd6] rounded-lg"
  />
                                      {authMode === "register" && <ul className="mt-3 grid sm:grid-cols-2 gap-1.5 text-[11px]">
                                          {[
    [passwordChecks.len, "8–128 characters"],
    [passwordChecks.upper, "At least 1 uppercase letter"],
    [passwordChecks.lower, "At least 1 lowercase letter"],
    [passwordChecks.digit, "At least 1 number"]
  ].map(([ok, label]) => <li
    key={String(label)}
    className={`flex items-center gap-1.5 ${ok ? "text-[#0b4a41] font-medium" : "text-[#868983]"}`}
  >
                                              <Check className="w-3 h-3" />
                                              <span>{label}</span>
                                            </li>)}
                                        </ul>}
                                    </div>
                                    {authMode === "register" && <div>
                                        <label className="block text-xs font-semibold text-[#111615] mb-1.5">
                                          Confirm Password
                                        </label>
                                        <input
    name="confirmPassword"
    type="password"
    value={authForm.confirmPassword}
    onChange={handleAuthInput}
    autoComplete="new-password"
    required
    className="w-full px-3.5 py-2.5 text-xs bg-[#f5f3ee] border border-[#e4dfd6] rounded-lg"
  />
                                        {authForm.confirmPassword && <p className={`mt-2 text-[11px] ${passwordChecks.match ? "text-[#0b4a41]" : "text-[#a43545]"}`}>
                                            {passwordChecks.match ? "Passwords match." : "Passwords do not match."}
                                          </p>}
                                      </div>}
                                    {authError && <div className="text-xs text-[#a43545]">{authError}</div>}
                                    <button
    type="submit"
    disabled={authLoading}
    className="w-full py-3 rounded-full bg-[#0b4a41] text-white text-xs font-semibold hover:bg-[#111615] disabled:opacity-50 transition-colors cursor-pointer"
  >
                                      {authLoading ? "Please wait..." : authMode === "register" ? "Create Account" : "Sign In"}
                                    </button>
                                  </form>
                                </>}
                            </div>

                          </div>
                        </div>}
                    </>}
                </div>
      </main>
      
      <CartDrawer
    open={bagOpen}
    items={bagItems}
    onClose={() => setBagOpen(false)}
    onUpdateQty={updateBagQty}
    onRemove={removeBagItem}
    onCheckout={handleCheckoutBag}
  />

      
      {cancelTargetId !== null && <div
    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111615]/50 backdrop-blur-xs"
    role="dialog"
    aria-modal="true"
  >
          <div className="bg-white border border-[#e4dfd6] rounded-2xl max-w-sm w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif-display text-2xl text-[#111615]">
                Cancel Appointment?
              </h3>
              <button
    type="button"
    onClick={() => setCancelTargetId(null)}
    className="w-7 h-7 rounded-full border border-[#e4dfd6] flex items-center justify-center cursor-pointer"
    aria-label="Close dialog"
  >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-[#585b56] mb-5 leading-relaxed">
              This will release your reserved time slot (#{cancelTargetId}) so other clients may book it.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
    type="button"
    onClick={() => setCancelTargetId(null)}
    className="px-4 py-2 rounded-full border border-[#e4dfd6] text-xs font-medium cursor-pointer"
  >
                Keep Visit
              </button>
              <button
    type="button"
    onClick={() => {
      handleUpdateBookingStatus(cancelTargetId, "Cancelled");
      showToast(`Appointment #${cancelTargetId} cancelled.`);
      setCancelTargetId(null);
    }}
    className="px-4 py-2 rounded-full bg-[#a43545] text-white text-xs font-semibold cursor-pointer"
  >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>}

      
      {toastMsg && <div
    role="status"
    className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-full bg-[#111615] text-white text-xs font-medium shadow-xl flex items-center gap-2"
  >
          <span className="w-2 h-2 rounded-full bg-[#67d5c4]" />
          <span>{toastMsg}</span>
        </div>}
    </div>;
}
export {
  App as default
};
