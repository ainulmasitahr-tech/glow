import { useState } from "react";
function BeforeAfterSlider({ beforeSrc, afterSrc, title }) {
  const [split, setSplit] = useState(50);
  return <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-[#e4dfd6] select-none bg-[#ece8df]">
      <img
    src={afterSrc}
    alt={`${title} after treatment`}
    className="absolute inset-0 w-full h-full object-cover"
    referrerPolicy="no-referrer"
  />
      <div
    className="absolute inset-0 overflow-hidden"
    style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
  >
        <img
    src={beforeSrc}
    alt={`${title} baseline`}
    className="absolute inset-0 w-full h-full object-cover grayscale-[22%] contrast-[0.94]"
    referrerPolicy="no-referrer"
  />
      </div>

      <div
    className="absolute top-0 bottom-0 w-0.5 bg-white shadow-md pointer-events-none"
    style={{ left: `${split}%` }}
  >
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white text-[#0b4a41] font-bold text-xs flex items-center justify-center shadow-lg">
          ⇆
        </div>
      </div>

      <input
    type="range"
    min={0}
    max={100}
    value={split}
    onChange={(e) => setSplit(Number(e.target.value))}
    aria-label={`Compare before and after for ${title}`}
    className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-10"
  />

      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#111615]/75 text-white text-[11px] font-semibold pointer-events-none">
        Before
      </span>
      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#0b4a41]/85 text-white text-[11px] font-semibold pointer-events-none">
        After
      </span>
    </div>;
}
export {
  BeforeAfterSlider
};
