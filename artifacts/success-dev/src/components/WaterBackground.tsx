export function WaterBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 0 }}>
      <style>{`
        @keyframes wave1 {
          0%   { transform: translateX(0)   translateY(0)   rotate(0deg); }
          50%  { transform: translateX(-2%) translateY(1%)  rotate(0.5deg); }
          100% { transform: translateX(0)   translateY(0)   rotate(0deg); }
        }
        @keyframes wave2 {
          0%   { transform: translateX(0)   translateY(0)   rotate(0deg); }
          50%  { transform: translateX(2%)  translateY(-1%) rotate(-0.4deg); }
          100% { transform: translateX(0)   translateY(0)   rotate(0deg); }
        }
        @keyframes wave3 {
          0%   { transform: translateX(0)   translateY(0); }
          33%  { transform: translateX(-1%) translateY(1.5%); }
          66%  { transform: translateX(1%)  translateY(-0.5%); }
          100% { transform: translateX(0)   translateY(0); }
        }
        @keyframes bubbleFloat {
          0%   { transform: translateY(0)    scale(1);   opacity: 0.4; }
          50%  { transform: translateY(-20px) scale(1.05); opacity: 0.7; }
          100% { transform: translateY(0)    scale(1);   opacity: 0.4; }
        }
        @keyframes shimmer {
          0%   { opacity: 0.03; }
          50%  { opacity: 0.08; }
          100% { opacity: 0.03; }
        }
        .wave-layer { position: absolute; inset: -20%; width: 140%; height: 140%; }
        .bubble { position: absolute; border-radius: 50%; animation: bubbleFloat ease-in-out infinite; }
      `}</style>

      {/* Deep ocean base */}
      <div className="absolute inset-0" style={{
        background: "linear-gradient(180deg, #020b14 0%, #041524 30%, #061d30 60%, #051520 100%)"
      }} />

      {/* Animated wave layers */}
      <svg className="wave-layer" style={{ animation: "wave1 18s ease-in-out infinite", opacity: 0.18 }} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="wg1" cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor="#0096c7" stopOpacity="1" />
            <stop offset="100%" stopColor="#023e8a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="720" cy="750" rx="900" ry="400" fill="url(#wg1)" />
        <ellipse cx="200" cy="850" rx="500" ry="250" fill="#0077b6" fillOpacity="0.3" />
        <ellipse cx="1300" cy="800" rx="450" ry="220" fill="#00b4d8" fillOpacity="0.2" />
      </svg>

      <svg className="wave-layer" style={{ animation: "wave2 24s ease-in-out infinite", opacity: 0.12 }} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="wg2" cx="30%" cy="60%" r="80%">
            <stop offset="0%" stopColor="#00b4d8" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#03045e" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="300" cy="600" rx="700" ry="350" fill="url(#wg2)" />
        <ellipse cx="1100" cy="700" rx="600" ry="300" fill="#0096c7" fillOpacity="0.25" />
      </svg>

      <svg className="wave-layer" style={{ animation: "wave3 30s ease-in-out infinite", opacity: 0.10 }} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <ellipse cx="900" cy="500" rx="800" ry="400" fill="#48cae4" fillOpacity="0.2" />
        <ellipse cx="100" cy="700" rx="400" ry="200" fill="#0077b6" fillOpacity="0.3" />
      </svg>

      {/* Caustic light shimmer lines */}
      <svg className="absolute inset-0 w-full h-full" style={{ animation: "shimmer 6s ease-in-out infinite", opacity: 0.05 }}>
        <defs>
          <linearGradient id="shimmer1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#90e0ef" />
            <stop offset="50%" stopColor="#caf0f8" />
            <stop offset="100%" stopColor="#90e0ef" />
          </linearGradient>
        </defs>
        <path d="M0 200 Q360 180 720 220 Q1080 260 1440 210" stroke="url(#shimmer1)" strokeWidth="2" fill="none" />
        <path d="M0 350 Q400 320 800 370 Q1100 400 1440 340" stroke="url(#shimmer1)" strokeWidth="1.5" fill="none" />
        <path d="M0 500 Q300 480 600 510 Q900 540 1440 490" stroke="url(#shimmer1)" strokeWidth="1" fill="none" />
        <path d="M0 650 Q500 630 900 660 Q1200 680 1440 640" stroke="url(#shimmer1)" strokeWidth="1" fill="none" />
      </svg>

      {/* Floating bubbles */}
      {[
        { left: "8%",  top: "70%", size: 6,  delay: "0s",   dur: "7s"  },
        { left: "18%", top: "55%", size: 4,  delay: "1.5s", dur: "9s"  },
        { left: "30%", top: "80%", size: 8,  delay: "3s",   dur: "11s" },
        { left: "55%", top: "65%", size: 5,  delay: "0.8s", dur: "8s"  },
        { left: "72%", top: "75%", size: 7,  delay: "2.2s", dur: "10s" },
        { left: "85%", top: "60%", size: 4,  delay: "4s",   dur: "7s"  },
        { left: "92%", top: "82%", size: 9,  delay: "1s",   dur: "12s" },
        { left: "45%", top: "88%", size: 3,  delay: "5s",   dur: "8s"  },
      ].map((b, i) => (
        <div
          key={i}
          className="bubble"
          style={{
            left: b.left, top: b.top,
            width: b.size, height: b.size,
            background: `radial-gradient(circle at 35% 35%, rgba(144,224,239,0.8), rgba(0,119,182,0.3))`,
            border: "1px solid rgba(144,224,239,0.4)",
            animationDelay: b.delay,
            animationDuration: b.dur,
          }}
        />
      ))}

      {/* Vignette top to blend with UI */}
      <div className="absolute inset-0" style={{
        background: "linear-gradient(180deg, rgba(2,11,20,0.85) 0%, rgba(2,11,20,0.2) 30%, rgba(2,11,20,0.1) 70%, rgba(2,11,20,0.7) 100%)"
      }} />
    </div>
  );
}
