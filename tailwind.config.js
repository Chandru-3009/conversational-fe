/** @type {import('tailwindcss').Config} */
const {
  default: flattenColorPalette,
} = require("tailwindcss/lib/util/flattenColorPalette");

module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html"
  ],
  darkMode: 'class', // Enable class-based dark mode
  theme: {
    extend: {
      colors: {
        // shadcn/ui color system - Bright Professional Theme
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          50: '#fef3ff',
          100: '#fce7ff',
          200: '#f9cfff',
          300: '#f5a8ff',
          400: '#ee70ff',
          500: '#e338ff',
          600: '#d018f0',
          700: '#b010d0',
          800: '#8f0fa5',
          900: '#761287',
          950: '#4c0664'
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
          50: '#f0fdff',
          100: '#ccf7fe',
          200: '#99eefd',
          300: '#55dffb',
          400: '#0bc5ea',
          500: '#00a8cc',
          600: '#0284a7',
          700: '#0a6a85',
          800: '#105569',
          900: '#134859',
          950: '#042e3c'
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
          50: '#fef7ee',
          100: '#feecd7',
          200: '#fcd5ae',
          300: '#f9b67a',
          400: '#f58d44',
          500: '#f26d1f',
          600: '#e35315',
          700: '#bc3f14',
          800: '#963318',
          900: '#792c16',
          950: '#411309'
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Premium Glassmorphism colors with enhanced depth
        'glass': {
          'ultra-light': 'rgba(255, 255, 255, 0.12)',
          'light': 'rgba(255, 255, 255, 0.18)',
          'medium': 'rgba(255, 255, 255, 0.25)',
          'strong': 'rgba(255, 255, 255, 0.35)',
          'dark': 'rgba(255, 255, 255, 0.08)',
          'border': 'rgba(255, 255, 255, 0.20)',
          'border-hover': 'rgba(255, 255, 255, 0.30)',
          'border-strong': 'rgba(255, 255, 255, 0.40)',
          'bg-dark': 'rgba(0, 0, 0, 0.02)',
          'bg-medium': 'rgba(0, 0, 0, 0.05)',
          'bg-strong': 'rgba(0, 0, 0, 0.08)'
        },
        // Enhanced text colors for maximum visibility on glass backgrounds
        'text': {
          'primary': 'rgba(15, 23, 42, 1)',      // Very dark slate for maximum readability
          'secondary': 'rgba(30, 41, 59, 1)',    // Dark slate
          'muted': 'rgba(51, 65, 85, 0.95)',     // Medium slate with high opacity
          'accent': 'rgba(15, 23, 42, 1)',       // Very dark slate accent
          'white': 'rgba(255, 255, 255, 1)',     // Pure white for dark backgrounds
          'light': 'rgba(248, 250, 252, 1)'      // Pure light for contrast
        },
        // Enhanced wellness color psychology palette
        wellness: {
          50: '#f0fdf4',   // Ultra light green
          100: '#dcfce7',  // Very light green
          200: '#bbf7d0',  // Light green
          300: '#86efac',  // Medium light green
          400: '#4ade80',  // Fresh green
          500: '#22c55e',  // Primary wellness green
          600: '#16a34a',  // Deep green
          700: '#15803d',  // Darker green
          800: '#166534',  // Very dark green
          900: '#14532d',  // Ultra dark green
        },
        vitality: {
          50: '#fffbeb',   // Ultra light amber
          100: '#fef3c7',  // Very light amber
          200: '#fde68a',  // Light amber
          300: '#fcd34d',  // Medium amber
          400: '#fbbf24',  // Bright amber
          500: '#f59e0b',  // Primary vitality amber
          600: '#d97706',  // Deep amber
          700: '#b45309',  // Darker amber
          800: '#92400e',  // Very dark amber
          900: '#78350f',  // Ultra dark amber
        },
        serenity: {
          50: '#eff6ff',   // Ultra light blue
          100: '#dbeafe',  // Very light blue
          200: '#bfdbfe',  // Light blue
          300: '#93c5fd',  // Medium blue
          400: '#60a5fa',  // Bright blue
          500: '#3b82f6',  // Primary serenity blue
          600: '#2563eb',  // Deep blue
          700: '#1d4ed8',  // Darker blue
          800: '#1e40af',  // Very dark blue
          900: '#1e3a8a',  // Ultra dark blue
        },
        growth: {
          50: '#f7fee7',   // Ultra light lime
          100: '#ecfccb',  // Very light lime
          200: '#d9f99d',  // Light lime
          300: '#bef264',  // Medium lime
          400: '#a3e635',  // Bright lime
          500: '#84cc16',  // Primary growth lime
          600: '#65a30d',  // Deep lime
          700: '#4d7c0f',  // Darker lime
          800: '#3f6212',  // Very dark lime
          900: '#365314',  // Ultra dark lime
        },
        // Enhanced bright colors for accent use
        'bright': {
          'pink': '#ec4899',      // Vibrant pink for energy
          'purple': '#8b5cf6',    // Rich purple for creativity
          'blue': '#3b82f6',      // Trust blue
          'cyan': '#06b6d4',      // Fresh cyan
          'green': '#10b981',     // Growth green
          'yellow': '#f59e0b',    // Vitality yellow
          'orange': '#f97316',    // Energy orange
          'red': '#ef4444'        // Alert red
        }
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic': 'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
        
        // Enhanced wellness-themed gradients with color psychology
        'wellness-gradient': 'linear-gradient(135deg, rgba(34, 197, 94, 0.95) 0%, rgba(59, 130, 246, 0.90) 25%, rgba(251, 191, 36, 0.85) 50%, rgba(168, 85, 247, 0.80) 75%, rgba(34, 197, 94, 0.95) 100%)',
        'nutrition-gradient': 'linear-gradient(135deg, rgba(34, 197, 94, 0.92) 0%, rgba(132, 204, 22, 0.88) 30%, rgba(34, 197, 94, 0.85) 60%, rgba(5, 150, 105, 0.90) 100%)',
        'energy-gradient': 'linear-gradient(135deg, rgba(251, 191, 36, 0.90) 0%, rgba(249, 115, 22, 0.85) 40%, rgba(220, 38, 38, 0.80) 80%, rgba(251, 191, 36, 0.90) 100%)',
        'calm-gradient': 'linear-gradient(135deg, rgba(59, 130, 246, 0.90) 0%, rgba(99, 102, 241, 0.85) 50%, rgba(168, 85, 247, 0.80) 100%)',
        
        // Professional health-themed gradients
        'hero-gradient': 'linear-gradient(135deg, rgba(34, 197, 94, 0.95) 0%, rgba(59, 130, 246, 0.90) 30%, rgba(251, 191, 36, 0.85) 70%, rgba(168, 85, 247, 0.80) 100%)',
        'bright-main': 'linear-gradient(135deg, rgba(16, 185, 129, 0.90) 0%, rgba(34, 197, 94, 0.85) 25%, rgba(59, 130, 246, 0.80) 50%, rgba(99, 102, 241, 0.85) 75%, rgba(168, 85, 247, 0.90) 100%)',
        'bright-secondary': 'linear-gradient(45deg, rgba(34, 197, 94, 0.85) 0%, rgba(59, 130, 246, 0.80) 50%, rgba(99, 102, 241, 0.85) 100%)',
        
        // Enhanced surface gradients with warm wellness tones
        'surface-gradient': 'linear-gradient(145deg, rgba(255,255,255,0.75) 0%, rgba(248,250,252,0.70) 25%, rgba(241,245,249,0.65) 50%, rgba(248,250,252,0.70) 75%, rgba(255,255,255,0.75) 100%)',
        'surface-bright': 'linear-gradient(135deg, rgba(34,197,94,0.12) 0%, rgba(59,130,246,0.10) 25%, rgba(251,191,36,0.08) 50%, rgba(168,85,247,0.06) 75%, rgba(34,197,94,0.12) 100%)',
        
        // Health-themed button gradients
        'button-gradient': 'linear-gradient(135deg, rgba(34, 197, 94, 0.95) 0%, rgba(59, 130, 246, 0.90) 50%, rgba(99, 102, 241, 0.95) 100%)',
        'button-secondary': 'linear-gradient(135deg, rgba(59, 130, 246, 0.90) 0%, rgba(99, 102, 241, 0.85) 50%, rgba(168, 85, 247, 0.90) 100%)',
        'button-accent': 'linear-gradient(135deg, rgba(16, 185, 129, 0.95) 0%, rgba(34, 197, 94, 0.90) 100%)',
        
        // Wellness-themed accent patterns
        'accent-gradient': 'linear-gradient(135deg, rgba(220, 252, 231, 0.8) 0%, rgba(191, 219, 254, 0.8) 50%, rgba(254, 240, 138, 0.8) 100%)',
        'card-gradient': 'linear-gradient(135deg, rgba(255,255,255,0.70) 0%, rgba(248,250,252,0.60) 50%, rgba(255,255,255,0.70) 100%)',
        
        // Health psychology gradients
        'trust-gradient': 'linear-gradient(135deg, rgba(34, 197, 94, 0.15) 0%, rgba(59, 130, 246, 0.12) 100%)',
        'vitality-gradient': 'linear-gradient(135deg, rgba(251, 191, 36, 0.15) 0%, rgba(249, 115, 22, 0.12) 100%)',
        'serenity-gradient': 'linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(168, 85, 247, 0.12) 100%)',
        'growth-gradient': 'linear-gradient(135deg, rgba(34, 197, 94, 0.15) 0%, rgba(132, 204, 22, 0.12) 100%)'
      },
      backdropBlur: {
        'xs': '2px',
        'sm': '4px',
        'md': '8px',
        'lg': '12px',
        'xl': '16px',
        '2xl': '24px',
        '3xl': '32px',
        '4xl': '40px'
      },
      boxShadow: {
        // Glassmorphism Shadow System
        'glass-xs': '0 2px 8px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.1)',
        'glass-sm': '0 4px 16px rgba(0, 0, 0, 0.08), 0 2px 4px rgba(0, 0, 0, 0.1)',
        'glass': '0 8px 32px rgba(0, 0, 0, 0.12), 0 4px 8px rgba(0, 0, 0, 0.1)',
        'glass-md': '0 12px 40px rgba(0, 0, 0, 0.15), 0 6px 12px rgba(0, 0, 0, 0.1)',
        'glass-lg': '0 20px 60px rgba(0, 0, 0, 0.20), 0 8px 16px rgba(0, 0, 0, 0.1)',
        'glass-xl': '0 32px 80px rgba(0, 0, 0, 0.25), 0 12px 24px rgba(0, 0, 0, 0.1)',
        'glass-2xl': '0 48px 120px rgba(0, 0, 0, 0.30), 0 16px 32px rgba(0, 0, 0, 0.1)',
        
        // Modern Depth System
        'depth-1': '0 1px 3px rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.24)',
        'depth-2': '0 3px 6px rgba(0, 0, 0, 0.15), 0 2px 4px rgba(0, 0, 0, 0.12)',
        'depth-3': '0 6px 12px rgba(0, 0, 0, 0.15), 0 4px 8px rgba(0, 0, 0, 0.12)',
        'depth-4': '0 12px 24px rgba(0, 0, 0, 0.15), 0 6px 12px rgba(0, 0, 0, 0.12)',
        'depth-5': '0 24px 48px rgba(0, 0, 0, 0.20), 0 12px 24px rgba(0, 0, 0, 0.15)',
        
        // Enhanced Glow Effects
        'glow-blue': '0 0 20px rgba(59, 130, 246, 0.3), 0 0 40px rgba(59, 130, 246, 0.1)',
        'glow-blue-lg': '0 0 30px rgba(59, 130, 246, 0.4), 0 0 60px rgba(59, 130, 246, 0.2)',
        'glow-purple': '0 0 20px rgba(147, 51, 234, 0.3), 0 0 40px rgba(147, 51, 234, 0.1)',
        'glow-purple-lg': '0 0 30px rgba(147, 51, 234, 0.4), 0 0 60px rgba(147, 51, 234, 0.2)',
        'glow-cyan': '0 0 20px rgba(6, 182, 212, 0.3), 0 0 40px rgba(6, 182, 212, 0.1)',
        'glow-cyan-lg': '0 0 30px rgba(6, 182, 212, 0.4), 0 0 60px rgba(6, 182, 212, 0.2)',
        
        // Legacy shadows for backwards compatibility
        'glass-hover': '0 16px 48px rgba(45, 55, 72, 0.2)',
        'glass-inset': 'inset 0 1px 0 rgba(255, 255, 255, 0.4)',
        'glass-border': '0 8px 32px rgba(43, 108, 176, 0.15)',
        'modern': '0 20px 25px -5px rgba(43, 108, 176, 0.15), 0 10px 10px -5px rgba(49, 130, 206, 0.1)',
        'modern-lg': '0 25px 50px -12px rgba(43, 108, 176, 0.25)',
        'glow': '0 0 20px rgba(43, 108, 176, 0.4)',
        'glow-lg': '0 0 40px rgba(49, 130, 206, 0.3)',
        'glow-bright': '0 0 30px rgba(66, 153, 225, 0.4)',
        'elevated': '0 32px 64px rgba(43, 108, 176, 0.2)',
        'colorful': '0 10px 30px rgba(43, 108, 176, 0.3), 0 0 20px rgba(49, 130, 206, 0.2)'
      },
      borderRadius: {
        'none': '0',
        'xs': '4px',
        'sm': '6px',
        'DEFAULT': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '20px',
        '2xl': '24px',
        '3xl': '32px',
        '4xl': '40px',
        'full': '9999px'
      },
      animation: {
        'gradient-shift': 'gradientShift 8s ease infinite',
        'gradient-fast': 'gradientShift 4s ease infinite',
        'floating-elements': 'floatingElements 20s ease-in-out infinite',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite alternate',
        'pulse-bright': 'pulseBright 1.5s ease-in-out infinite alternate',
        'fade-in-up': 'fadeInUp 0.6s ease-out',
        'fade-in-down': 'fadeInDown 0.6s ease-out',
        'slide-in-right': 'slideInRight 0.5s ease-out',
        'scale-in': 'scaleIn 0.4s ease-out',
        'bounce-subtle': 'bounceSubtle 2s ease-in-out infinite',
        'bounce-bright': 'bounceBright 2s ease-in-out infinite',
        'shimmer': 'shimmer 2s ease-in-out infinite',
        'shimmer-bright': 'shimmerBright 1.5s ease-in-out infinite',
        'mic-pulse': 'micPulse 1.5s ease-in-out infinite',
        'recording-ripple': 'recordingRipple 1.5s ease-out infinite',
        'voice-wave': 'voiceWave 1s ease-in-out infinite alternate',
        'rainbow': 'rainbow 3s ease-in-out infinite',
        'shine': 'shine var(--shine-pulse-duration, 4s) ease-out infinite',
        'pulse': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'
      },
      keyframes: {
        gradientShift: {
          '0%, 100%': { 
            backgroundPosition: '0% 50%',
            backgroundSize: '200% 200%' 
          },
          '50%': { 
            backgroundPosition: '100% 50%',
            backgroundSize: '200% 200%' 
          }
        },
        floatingElements: {
          '0%, 100%': { 
            transform: 'translateY(0px) rotate(0deg)',
            opacity: '0.8'
          },
          '33%': { 
            transform: 'translateY(-15px) rotate(120deg)',
            opacity: '1'
          },
          '66%': { 
            transform: 'translateY(-8px) rotate(240deg)',
            opacity: '0.9'
          }
        },
        pulseGlow: {
          '0%': { 
            boxShadow: '0 0 20px rgba(43, 108, 176, 0.4)',
            transform: 'scale(1)'
          },
          '100%': { 
            boxShadow: '0 0 40px rgba(49, 130, 206, 0.6)',
            transform: 'scale(1.02)'
          }
        },
        pulseBright: {
          '0%': { 
            boxShadow: '0 0 15px rgba(66, 153, 225, 0.4)',
            transform: 'scale(1)'
          },
          '100%': { 
            boxShadow: '0 0 35px rgba(66, 153, 225, 0.7)',
            transform: 'scale(1.03)'
          }
        },
        fadeInUp: {
          '0%': { 
            opacity: '0',
            transform: 'translateY(30px)'
          },
          '100%': { 
            opacity: '1',
            transform: 'translateY(0)'
          }
        },
        fadeInDown: {
          '0%': { 
            opacity: '0',
            transform: 'translateY(-30px)'
          },
          '100%': { 
            opacity: '1',
            transform: 'translateY(0)'
          }
        },
        slideInRight: {
          '0%': { 
            opacity: '0',
            transform: 'translateX(30px)'
          },
          '100%': { 
            opacity: '1',
            transform: 'translateX(0)'
          }
        },
        scaleIn: {
          '0%': { 
            opacity: '0',
            transform: 'scale(0.9)'
          },
          '100%': { 
            opacity: '1',
            transform: 'scale(1)'
          }
        },
        bounceSubtle: {
          '0%, 100%': { 
            transform: 'translateY(0px)',
            animationTimingFunction: 'cubic-bezier(0.8, 0, 1, 1)'
          },
          '50%': { 
            transform: 'translateY(-8px)',
            animationTimingFunction: 'cubic-bezier(0, 0, 0.2, 1)'
          }
        },
        bounceBright: {
          '0%, 100%': { 
            transform: 'translateY(0px) scale(1)',
            filter: 'brightness(1)'
          },
          '50%': { 
            transform: 'translateY(-12px) scale(1.05)',
            filter: 'brightness(1.2)'
          }
        },
        shimmer: {
          '0%': { 
            backgroundPosition: '-200% 0'
          },
          '100%': { 
            backgroundPosition: '200% 0'
          }
        },
        shimmerBright: {
          '0%': { 
            backgroundPosition: '-200% 0',
            opacity: '0.6'
          },
          '50%': {
            opacity: '1'
          },
          '100%': { 
            backgroundPosition: '200% 0',
            opacity: '0.6'
          }
        },
        micPulse: {
          '0%': { 
            transform: 'scale(1)',
            boxShadow: '0 0 0 0 rgba(43, 108, 176, 0.7)'
          },
          '70%': { 
            transform: 'scale(1.05)',
            boxShadow: '0 0 0 10px rgba(43, 108, 176, 0)'
          },
          '100%': { 
            transform: 'scale(1)',
            boxShadow: '0 0 0 0 rgba(43, 108, 176, 0)'
          }
        },
        recordingRipple: {
          '0%': { 
            transform: 'scale(1)',
            opacity: '1'
          },
          '100%': { 
            transform: 'scale(2.5)',
            opacity: '0'
          }
        },
        voiceWave: {
          '0%': { 
            transform: 'scaleY(1)'
          },
          '100%': { 
            transform: 'scaleY(1.5)'
          }
        },
        rainbow: {
          '0%': { 
            filter: 'hue-rotate(0deg)'
          },
          '100%': { 
            filter: 'hue-rotate(360deg)'
          }
        },
        shine: {
          'from': {
            'backgroundPosition': '0 0'
          },
          'to': {
            'backgroundPosition': '-200% 0'
          }
        },
        pulse: {
          '0%, 100%': {
            opacity: '1'
          },
          '50%': {
            opacity: '0.6'
          }
        }
      },
      fontFamily: {
        'display': ['Inter', 'system-ui', 'sans-serif'],
        'body': ['Inter', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [addVariablesForColors],
};

// This plugin adds each Tailwind color as a global CSS variable, e.g. var(--gray-200).
function addVariablesForColors({ addBase, theme }) {
  let allColors = flattenColorPalette(theme("colors"));
  let newVars = Object.fromEntries(
    Object.entries(allColors).map(([key, val]) => [`--${key}`, val])
  );
 
  addBase({
    ":root": newVars,
  });
} 