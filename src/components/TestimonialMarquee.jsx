import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Send, Star } from "lucide-react";
function TestimonialMarquee({
  reviews,
  selectableItems,
  onSubmitReview
}) {
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const groupRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [selectedItem, setSelectedItem] = useState(selectableItems[0] || "");
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [formMsg, setFormMsg] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const stats = useMemo(() => {
    const total = reviews.length;
    const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;
    reviews.forEach((r) => {
      const s = Math.max(1, Math.min(5, r.rating));
      dist[s] = (dist[s] || 0) + 1;
      sum += s;
    });
    const avg = total > 0 ? (sum / total).toFixed(1) : "0.0";
    return { total, avg, dist };
  }, [reviews]);
  useEffect(() => {
    setSelectedItem((current) =>
      selectableItems.includes(current)
        ? current
        : selectableItems[0] || "",
    );
  }, [selectableItems]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches || reviews.length < 2) return;
    let offset = 0;
    let rafId = 0;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1e3);
      last = now;
      const loopW = groupRef.current?.scrollWidth || 0;
      if (!paused && !hovered && loopW > 0 && trackRef.current) {
        offset -= 34 * dt;
        if (Math.abs(offset) >= loopW) {
          offset += loopW;
        }
        trackRef.current.style.transform = `translate3d(${offset}px, 0, 0)`;
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [paused, hovered, reviews.length]);
  const handlePublish = async (e) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (cleaned.length < 8) {
      setFormMsg({
        type: "error",
        text: "Please share at least 8 characters describing your experience."
      });
      return;
    }
    setSubmitting(true);
    setFormMsg(null);
    try {
      const succeeded = await onSubmitReview({
        itemTitle: selectedItem,
        rating,
        text: cleaned,
      });
      if (!succeeded) {
        setFormMsg({
          type: "error",
          text: "Your reflection could not be published. Please try again.",
        });
        return;
      }
      setText("");
      setRating(5);
      setFormMsg({
        type: "success",
        text: "Thank you \u2014 your client reflection is now live in the marquee.",
      });
    } catch {
      setFormMsg({
        type: "error",
        text: "Your reflection could not be published. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };
  return <section className="px-6 md:px-14 py-16 bg-[#f5f3ee] border-t border-[#e4dfd6]">
      <div className="max-w-[1200px] mx-auto">
        <div className="text-center max-w-xl mx-auto mb-10">
          <div className="text-[11px] uppercase tracking-[0.18em] text-[#0b4a41] font-bold mb-2">
            04 / Client Reflections
          </div>
          <h2 className="font-serif-display text-4xl md:text-5xl text-[#111615] font-light mb-3">
            Words From Our Studio
          </h2>
          <p className="text-xs md:text-sm text-[#585b56]">
            Aggregate metrics reflect unique stored reviews. Sample entries are clearly marked as
            demonstration records.
          </p>
        </div>

        
        <div className="grid md:grid-cols-[0.8fr_1.2fr] gap-7 bg-white border border-[#e4dfd6] rounded-2xl p-6 md:p-8 mb-6 items-center">
          <div>
            <div className="font-serif-display text-5xl md:text-6xl text-[#0b4a41] tabular-nums leading-none">
              {stats.avg}
            </div>
            <div className="flex items-center gap-1 my-2 text-[#c57184]">
              {[1, 2, 3, 4, 5].map((s) => <Star key={s} className="w-4 h-4 fill-current" />)}
            </div>
            <p className="text-xs text-[#585b56] tabular-nums">
              Based on <strong className="text-[#111615]">{stats.total}</strong> stored reviews
            </p>
          </div>

          <div className="space-y-1.5">
            {[5, 4, 3, 2, 1].map((s) => {
    const count = stats.dist[s] || 0;
    const pct = stats.total > 0 ? Math.round(count / stats.total * 100) : 0;
    return <div
      key={s}
      className="grid grid-cols-[36px_1fr_30px] items-center gap-2.5 text-xs text-[#585b56]"
    >
                  <span className="tabular-nums">{s} ★</span>
                  <div className="h-2 rounded-full bg-[#f5f3ee] overflow-hidden">
                    <div
      className="h-full rounded-full"
      style={{
        width: `${pct}%`,
        background: "linear-gradient(90deg, #f3b7c4, #0b4a41)"
      }}
    />
                  </div>
                  <span className="tabular-nums text-right">{count}</span>
                </div>;
  })}
          </div>
        </div>

        
        <div className="flex items-center justify-between gap-4 mb-3">
          <span className="text-xs text-[#585b56]">
            Hover over any card to pause and read comfortably
          </span>
          <button
    type="button"
    onClick={() => setPaused((p) => !p)}
    className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#e4dfd6] text-xs font-medium text-[#111615] hover:border-[#0b4a41] cursor-pointer"
  >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{paused ? "Resume stream" : "Pause stream"}</span>
          </button>
        </div>

        
        <div
    ref={viewportRef}
    onMouseEnter={() => setHovered(true)}
    onMouseLeave={() => setHovered(false)}
    className="relative overflow-hidden py-2"
    style={{
      WebkitMaskImage: "linear-gradient(90deg, transparent 0%, #000 5%, #000 95%, transparent 100%)",
      maskImage: "linear-gradient(90deg, transparent 0%, #000 5%, #000 95%, transparent 100%)"
    }}
  >
          <div ref={trackRef} className="flex w-max will-change-transform">
            <div ref={groupRef} className="flex gap-5 pr-5">
              {reviews.map((r) => <article
    key={r.id}
    className="w-[310px] sm:w-[340px] shrink-0 bg-white border border-[#e4dfd6] rounded-xl p-6 flex flex-col justify-between shadow-[0_8px_24px_rgba(17,22,21,0.04)]"
  >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs tracking-wider text-[#c57184]">
                        {"\u2605".repeat(r.rating)}
                        {"\u2606".repeat(5 - r.rating)}
                      </span>
                      <span className="text-[11px] text-[#868983]">
                        {r.isSample ? "Sample Demo" : r.isVerified ? "Verified Visit" : "Member"}
                      </span>
                    </div>
                    <p className="text-xs sm:text-[13.5px] text-[#585b56] leading-relaxed mb-5">
                      &ldquo;{r.text}&rdquo;
                    </p>
                  </div>
                  <div className="flex items-center gap-3 pt-3 border-t border-[#e4dfd6]">
                    <div className="w-9 h-9 rounded-full bg-[#e4f8f4] text-[#0b4a41] flex items-center justify-center text-xs font-bold shrink-0">
                      {r.reviewer.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-[#111615] truncate">
                        {r.reviewer}
                      </h4>
                      <p className="text-[11px] text-[#868983] truncate">
                        {r.itemTitle} · {r.reviewDate}
                      </p>
                    </div>
                  </div>
                </article>)}
            </div>

            <div aria-hidden="true" className="flex gap-5 pr-5">
              {reviews.map((r) => <article
    key={`clone-${r.id}`}
    className="w-[310px] sm:w-[340px] shrink-0 bg-white border border-[#e4dfd6] rounded-xl p-6 flex flex-col justify-between shadow-[0_8px_24px_rgba(17,22,21,0.04)]"
  >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs tracking-wider text-[#c57184]">
                        {"\u2605".repeat(r.rating)}
                        {"\u2606".repeat(5 - r.rating)}
                      </span>
                      <span className="text-[11px] text-[#868983]">
                        {r.isSample ? "Sample Demo" : r.isVerified ? "Verified Visit" : "Member"}
                      </span>
                    </div>
                    <p className="text-xs sm:text-[13.5px] text-[#585b56] leading-relaxed mb-5">
                      &ldquo;{r.text}&rdquo;
                    </p>
                  </div>
                  <div className="flex items-center gap-3 pt-3 border-t border-[#e4dfd6]">
                    <div className="w-9 h-9 rounded-full bg-[#e4f8f4] text-[#0b4a41] flex items-center justify-center text-xs font-bold shrink-0">
                      {r.reviewer.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-[#111615] truncate">
                        {r.reviewer}
                      </h4>
                      <p className="text-[11px] text-[#868983] truncate">
                        {r.itemTitle} · {r.reviewDate}
                      </p>
                    </div>
                  </div>
                </article>)}
            </div>
          </div>
        </div>

        
        <form
    onSubmit={handlePublish}
    className="mt-8 bg-white border border-[#e4dfd6] rounded-2xl p-6 md:p-8"
  >
          <div className="mb-4">
            <div className="text-[11px] uppercase tracking-[0.16em] font-bold text-[#0b4a41]">
              Your Voice
            </div>
            <h3 className="font-serif-display text-3xl text-[#111615] font-light">
              Share Your Experience
            </h3>
          </div>

          {formMsg && <div
    className={`mb-4 px-4 py-3 rounded-lg text-xs border ${formMsg.type === "success" ? "bg-[#e7f6f3] border-[#bfeae2] text-[#0b4a41]" : "bg-[#fdf1f2] border-[#f5cfd4] text-[#a43545]"}`}
  >
              {formMsg.text}
            </div>}

          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold text-[#111615] mb-1.5">
                Treatment or Formulation
              </label>
              <select
    value={selectedItem}
    onChange={(e) => setSelectedItem(e.target.value)}
    className="w-full px-3.5 py-2.5 text-xs bg-[#f5f3ee] border border-[#e4dfd6] rounded-lg"
  >
                {selectableItems.map((it) => <option key={it} value={it}>
                    {it}
                  </option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111615] mb-1.5">
                Star Rating
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((s) => <button
    key={s}
    type="button"
    onClick={() => setRating(s)}
    aria-label={`${s} stars`}
    className={`w-9 h-9 rounded-lg border text-sm transition-colors cursor-pointer ${s <= rating ? "bg-[#fdf2f5] border-[#f3b7c4] text-[#c57184]" : "bg-[#f5f3ee] border-[#e4dfd6] text-[#868983]"}`}
  >
                    ★
                  </button>)}
              </div>
            </div>
          </div>

          <div className="mb-4">
            <div className="flex justify-between text-xs mb-1.5">
              <label className="font-semibold text-[#111615]">
                Your Reflection (8–500 characters)
              </label>
              <span className="tabular-nums text-[#868983]">{text.length} / 500</span>
            </div>
            <textarea
    value={text}
    onChange={(e) => setText(e.target.value)}
    maxLength={500}
    rows={3}
    placeholder="Tell future guests how your skin felt after the session..."
    className="w-full px-3.5 py-2.5 text-xs bg-[#f5f3ee] border border-[#e4dfd6] rounded-lg resize-y"
  />
          </div>

          <button
    type="submit"
    disabled={submitting || !selectedItem}
    aria-busy={submitting}
    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0b4a41] text-white text-xs font-semibold hover:bg-[#111615] transition-colors cursor-pointer"
  >
            <Send className="w-3.5 h-3.5" />
            <span>Publish Reflection</span>
          </button>
        </form>
      </div>
    </section>;
}
export {
  TestimonialMarquee
};
