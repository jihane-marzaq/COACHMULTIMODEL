'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/context/authStore';
import { useEffect, useRef, useState } from 'react';

export default function Home() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const [score, setScore] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);

  // Count-up animation for score
  useEffect(() => {
    let current = 0;
    const target = 87;
    const duration = 1800;
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      current = Math.floor(target * ease);
      setScore(current);
      if (progress < 1) requestAnimationFrame(tick);
    };
    const timeout = setTimeout(() => requestAnimationFrame(tick), 300);
    return () => clearTimeout(timeout);
  }, []);

  // Waveform animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const container = canvas.parentElement;
      if (container) {
        width = container.clientWidth;
        height = container.clientHeight;
        canvas.width = width;
        canvas.height = height;
      }
    };

    resize();

    const draw = () => {
      if (!ctx || !canvas) return;
      if (width === 0 || height === 0) {
        resize();
        return;
      }

      ctx.clearRect(0, 0, width, height);
      const bars = 65;
      const barWidth = 2.5;
      const spacing = (width - bars * barWidth) / (bars - 1);

      const gradient = ctx.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, '#A855F7');
      gradient.addColorStop(1, '#06B6D4');
      
      ctx.strokeStyle = gradient;
      ctx.lineWidth = barWidth;
      ctx.lineCap = 'round';

      for (let i = 0; i < bars; i++) {
        const x = i * (barWidth + spacing) + barWidth / 2;
        const seed = Math.sin(i * 0.5 + frame * 0.05) * 0.6 + 0.4;
        const barHeight = 8 + seed * (height - 16);
        const y = (height - barHeight) / 2;
        
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + barHeight);
        ctx.stroke();
      }

      frame++;
      animFrameRef.current = requestAnimationFrame(draw);
    };

    draw();

    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="page-container">
      {/* Background orbs avec effet de couleur */}
      <div className="orb orb-1" />
      <div className="orb orb-2" />
      <div className="orb orb-3" />
      <div className="noise-overlay" />

      <div className="content-wrapper">
        {/* Navigation */}
        <nav className="navbar">
          <div className="logo">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="6" y="6" width="12" height="12" rx="3" fill="#A855F7"/>
              <rect x="14" y="14" width="12" height="12" rx="3" fill="#8B5CF6"/>
              <rect x="6" y="14" width="8" height="8" rx="2" fill="#D8B4FE"/>
            </svg>
            <span className="logo-text">PrepInterview</span>
          </div>
          
          <div className="nav-links">
            <a className="nav-link">Features</a>
            <a className="nav-link">How it works</a>
            <a className="nav-link">Pricing</a>
            <a className="nav-link">Resources</a>
          </div>
          
          <div className="nav-buttons">
            <Link href="/auth/login" className="btn-signin">Sign in</Link>
          </div>
        </nav>

        {/* Hero Section */}
        <main className="hero">
          {/* Left side */}
          <div className="hero-left">
            <h1 className="title">
              Your next<br />
              offer starts here
            </h1>

            <p className="description">
              AI-powered interview coaching that helps you practice<br />
              smarter, get feedback instantly, and land the job you deserve.
            </p>

            <div className="cta-group">
              <button
                onClick={() => router.push(isAuthenticated ? '/record' : '/auth/login')}
                className="cta-primary"
              >
                Start free practice &rarr;
              </button>
              <button className="cta-secondary">
                Watch demo 
                <span className="play-icon-wrapper">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
              </button>
            </div>

            <div className="stats">
              <div className="stat-item">
                <div className="stat-icon-wrapper">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <div>
                  <div className="stat-number">10K+</div>
                  <div className="stat-label">Professionals coached</div>
                </div>
              </div>
              <div className="stat-item">
                <div className="stat-icon-wrapper">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <div>
                  <div className="stat-number">95%</div>
                  <div className="stat-label">Score improvement</div>
                </div>
              </div>
              <div className="stat-item">
                <div className="stat-icon-wrapper">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <div>
                  <div className="stat-number">4.9/5</div>
                  <div className="stat-label">User satisfaction</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right side - Carte Live Session */}
          <div className="hero-right">
            <div className="card-glow-cyan" />
            <div className="card-glow-purple" />
            <div className="live-card">
              <div className="card-header">
                <h3 className="card-title">Live Session</h3>
                <div className="ai-badge">
                  <span className="ai-dot blue" />
                  <span>AI Coach</span>
                </div>
              </div>

              <div className="card-body">
                <div className="score-section">
                  <div className="current-score-label">Current Score</div>
                  <div className="score-circle">
                    <svg viewBox="0 0 140 140" className="progress-ring">
                      <defs>
                        <linearGradient id="score-gradient" x1="0%" y1="50%" x2="100%" y2="50%">
                          <stop offset="0%" stopColor="#A855F7" />
                          <stop offset="100%" stopColor="#06B6D4" />
                        </linearGradient>
                      </defs>
                      <circle cx="70" cy="70" r="60" fill="none" stroke="rgba(139,92,246,0.15)" strokeWidth="8" />
                      <circle cx="70" cy="70" r="60" fill="none" stroke="url(#score-gradient)" strokeWidth="8"
                              strokeLinecap="round" strokeDasharray="376.99" strokeDashoffset="48"
                              transform="rotate(-90 70 70)" />
                    </svg>
                    <div className="score-content">
                      <span className="score-number">{score}</span>
                      <span className="score-total">/100</span>
                    </div>
                  </div>
                </div>

                <div className="metrics-container">
                  <div className="metric-item">
                    <span className="metric-name">Pace</span>
                    <span className="metric-value cyan">Good</span>
                  </div>
                  <div className="metric-item">
                    <span className="metric-name">Clarity</span>
                    <span className="metric-value green">Excellent</span>
                  </div>
                  <div className="metric-item">
                    <span className="metric-name">Confidence</span>
                    <span className="metric-value cyan">Strong</span>
                  </div>
                  <div className="metric-item">
                    <span className="metric-name">Fillers</span>
                    <span className="metric-value purple">Minimal</span>
                  </div>
                </div>
              </div>

              {/* Waveform */}
              <div className="waveform-container">
                <canvas ref={canvasRef} className="waveform" />
              </div>

              {/* Footer message */}
              <div className="card-footer">
                <span className="footer-dot" />
                <span>You're doing great! Keep going.</span>
              </div>
            </div>
          </div>
        </main>
      </div>

      <style jsx>{`
        .page-container {
          min-height: 100vh;
          background: #0a0812;
          color: #f1f0ff;
          font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif;
          position: relative;
          overflow-x: hidden;
        }

        /* Orbes d'arrière-plan */
        .orb {
          position: fixed;
          border-radius: 50%;
          pointer-events: none;
          filter: blur(100px);
          z-index: 0;
        }
        .orb-1 {
          width: 500px;
          height: 500px;
          background: radial-gradient(circle, rgba(124,58,237,0.15) 0%, transparent 70%);
          top: -200px;
          left: -150px;
        }
        .orb-2 {
          width: 600px;
          height: 600px;
          background: radial-gradient(circle, rgba(6,182,212,0.1) 0%, transparent 70%);
          bottom: -150px;
          right: -100px;
        }
        .orb-3 {
          width: 400px;
          height: 400px;
          background: radial-gradient(circle, rgba(139,92,246,0.08) 0%, transparent 70%);
          top: 40%;
          left: 40%;
        }
        .noise-overlay {
          position: fixed;
          inset: 0;
          opacity: 0.02;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
          background-size: 200px;
          pointer-events: none;
        }

        .content-wrapper {
          position: relative;
          z-index: 1;
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 40px;
        }

        /* Navigation */
        .navbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 24px 0;
          margin-bottom: 60px;
        }

        .logo {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .logo-text {
          font-size: 20px;
          font-weight: 600;
          color: #f1f0ff;
          letter-spacing: -0.3px;
        }

        .nav-links {
          display: flex;
          gap: 40px;
          margin-left: auto;
          margin-right: 40px;
        }

        .nav-link {
          color: #9ca3af;
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          transition: color 0.2s;
        }

        .nav-link:hover {
          color: #e5e7eb;
        }

        .nav-buttons {
          display: flex;
          gap: 12px;
        }

        .btn-signin {
          padding: 10px 24px;
          background: transparent;
          border: 1px solid rgba(255,255,255,0.15);
          border-radius: 20px;
          color: #fff;
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.3s;
          text-decoration: none;
          display: inline-block;
        }

        .btn-signin:hover {
          background: rgba(255,255,255,0.05);
          border-color: rgba(255,255,255,0.3);
        }

        /* Hero */
        .hero {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 60px;
          align-items: center;
          padding: 20px 0 60px 0;
        }

        .hero-left {
          animation: fadeInUp 0.6s ease-out;
        }

        .title {
          font-size: clamp(48px, 5.5vw, 76px);
          font-weight: 300;
          line-height: 1.1;
          letter-spacing: -0.02em;
          color: #f8fafc;
          margin-bottom: 24px;
        }

        .description {
          font-size: 16px;
          color: #9ca3af;
          line-height: 1.6;
          max-width: 460px;
          margin-bottom: 40px;
        }

        .cta-group {
          display: flex;
          gap: 24px;
          margin-bottom: 60px;
          align-items: center;
        }

        .cta-primary {
          padding: 14px 28px;
          background: linear-gradient(135deg, #7c3aed, #5b21b6);
          border: none;
          border-radius: 14px;
          color: white;
          font-size: 15px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.3s;
          box-shadow: 0 0 30px rgba(124,58,237,0.4);
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .cta-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 0 40px rgba(124,58,237,0.6);
        }

        .cta-secondary {
          background: transparent;
          border: none;
          color: #d1d5db;
          font-size: 15px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.3s;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 0;
        }

        .cta-secondary:hover {
          color: white;
        }

        .play-icon-wrapper {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          border: 1px solid rgba(255,255,255,0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          color: #d1d5db;
          transition: all 0.3s;
        }

        .cta-secondary:hover .play-icon-wrapper {
          border-color: rgba(255,255,255,0.5);
          color: white;
          transform: scale(1.05);
        }

        /* Stats */
        .stats {
          display: flex;
          gap: 40px;
        }

        .stat-item {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .stat-icon-wrapper {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: rgba(124,58,237,0.1);
          border: 1px solid rgba(124,58,237,0.3);
          display: flex;
          align-items: center;
          justify-content: center;
          color: #a855f7;
        }

        .stat-number {
          font-size: 18px;
          font-weight: 600;
          color: white;
          line-height: 1.2;
        }

        .stat-label {
          font-size: 12px;
          color: #9ca3af;
        }

        /* Right side */
        .hero-right {
          display: flex;
          justify-content: center;
          align-items: center;
          position: relative;
        }

        .card-glow-cyan {
          position: absolute;
          width: 300px;
          height: 300px;
          background: #06b6d4;
          border-radius: 50%;
          filter: blur(80px);
          opacity: 0.5;
          bottom: 0;
          left: -20px;
          z-index: 1;
          animation: pulseGlowCyan 4s ease-in-out infinite;
        }

        .card-glow-purple {
          position: absolute;
          width: 300px;
          height: 300px;
          background: #a855f7;
          border-radius: 50%;
          filter: blur(80px);
          opacity: 0.4;
          top: -20px;
          right: -20px;
          z-index: 1;
          animation: pulseGlowPurple 5s ease-in-out infinite;
        }

        @keyframes pulseGlowCyan {
          0%, 100% { opacity: 0.4; transform: scale(1) translate(0px, 0px); }
          50% { opacity: 0.6; transform: scale(1.05) translate(10px, -10px); }
        }

        @keyframes pulseGlowPurple {
          0%, 100% { opacity: 0.3; transform: scale(1) translate(0px, 0px); }
          50% { opacity: 0.5; transform: scale(1.05) translate(-10px, 10px); }
        }

        .live-card {
          background: rgba(15, 12, 28, 0.7);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 24px;
          padding: 32px;
          width: 420px;
          position: relative;
          z-index: 2;
          box-shadow: -20px 30px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1);
          transform-style: preserve-3d;
          animation: floatCard 6s ease-in-out infinite;
        }

        @keyframes floatCard {
          0%, 100% { transform: perspective(1200px) rotateY(-8deg) rotateX(4deg) translateY(0px); }
          50% { transform: perspective(1200px) rotateY(-8deg) rotateX(4deg) translateY(-12px); }
        }

        .card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 28px;
        }

        .card-title {
          font-size: 15px;
          font-weight: 500;
          color: #e5e7eb;
        }

        .ai-badge {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .ai-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
        }

        .ai-dot.blue {
          background: #06b6d4;
          box-shadow: 0 0 8px rgba(6,182,212,0.6);
          animation: blink 2s ease-in-out infinite;
        }

        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }

        .ai-badge span:last-child {
          font-size: 12px;
          color: #9ca3af;
        }

        /* Card Body (Score + Metrics) */
        .card-body {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 40px;
          gap: 30px;
        }

        .score-section {
          display: flex;
          flex-direction: column;
        }

        .current-score-label {
          font-size: 12px;
          color: #6b7280;
          margin-bottom: 16px;
          letter-spacing: 0.5px;
        }

        .score-circle {
          position: relative;
          width: 150px;
          height: 150px;
        }

        .progress-ring {
          width: 100%;
          height: 100%;
        }

        .score-content {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }

        .score-number {
          font-size: 56px;
          font-weight: 300;
          color: white;
          line-height: 1;
        }

        .score-total {
          font-size: 14px;
          color: #6b7280;
          margin-top: 4px;
        }

        .metrics-container {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          height: 150px;
          padding-top: 32px;
        }

        .metric-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .metric-name {
          font-size: 12px;
          color: #6b7280;
          font-weight: 400;
        }

        .metric-value {
          font-size: 13px;
          font-weight: 500;
        }

        .metric-value.cyan { color: #06b6d4; }
        .metric-value.green { color: #10b981; }
        .metric-value.purple { color: #a855f7; }

        /* Waveform */
        .waveform-container {
          height: 40px;
          width: 100%;
          margin-bottom: 24px;
          display: flex;
          align-items: center;
        }

        .waveform {
          width: 100%;
          height: 100%;
          display: block;
        }

        /* Card footer */
        .card-footer {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .footer-dot {
          width: 6px;
          height: 6px;
          background: #10b981;
          border-radius: 50%;
          box-shadow: 0 0 8px rgba(16,185,129,0.5);
        }

        .card-footer span:last-child {
          font-size: 12px;
          color: #9ca3af;
        }

        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (max-width: 968px) {
          .hero {
            grid-template-columns: 1fr;
            gap: 50px;
          }
          
          .nav-links {
            display: none;
          }
          
          .stats {
            flex-wrap: wrap;
          }
          
          .card-body {
            gap: 30px;
          }
        }

        @media (max-width: 768px) {
          .content-wrapper {
            padding: 0 24px;
          }
          
          .live-card {
            width: 100%;
            max-width: 420px;
            padding: 24px;
          }
        }
      `}</style>
    </div>
  );
}