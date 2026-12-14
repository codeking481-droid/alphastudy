/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
  		opacity: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [i, `${i / 100}`])),
  		borderRadius: {
  			lg: 'var(--radius)',
			xl: '1.25rem',
			'2xl': '1.25rem',
			'3xl': '1.5rem',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
			// Dark premium green game palette (finishable-game): legacy
			// colour names remapped for a near-black green UI. 50/100 are
			// dark tint surfaces, 600 is the saturated action colour,
			// 700-900 are light tints readable as text on dark.
			ink: '#0B1210', panel: '#151D1A', panel2: '#1A2420',
			mint: '#10B981', deepgreen: '#00A86B', gold: '#D4AF37',
			indigo: { 50:'#122019', 100:'#182A21', 200:'#234034', 300:'#2F5D4A', 400:'#34D399', 500:'#10B981', 600:'#00A86B', 700:'#059669', 800:'#6EE7B7', 900:'#A7F3D0', 950:'#0B1210' },
			violet: { 50:'#122019', 100:'#182A21', 200:'#234034', 300:'#2F5D4A', 400:'#34D399', 500:'#10B981', 600:'#00A86B', 700:'#059669', 800:'#6EE7B7', 900:'#A7F3D0', 950:'#0B1210' },
			purple: { 50:'#122019', 100:'#182A21', 200:'#234034', 300:'#2F5D4A', 400:'#34D399', 500:'#10B981', 600:'#00A86B', 700:'#059669', 800:'#6EE7B7', 900:'#A7F3D0', 950:'#0B1210' },
			fuchsia: { 50:'#122019', 100:'#182A21', 200:'#234034', 300:'#2F5D4A', 400:'#34D399', 500:'#10B981', 600:'#00A86B', 700:'#059669', 800:'#6EE7B7', 900:'#A7F3D0', 950:'#0B1210' },
			slate: { 50:'#151D1A', 100:'#1A2420', 200:'#26332D', 300:'#3A4A42', 400:'#9CA3AF', 500:'#A8B3AD', 600:'#C4CCC7', 700:'#D8DEDA', 800:'#E8ECEA', 900:'#F5F7F6', 950:'#0B1210' },
			gray: { 50:'#151D1A', 100:'#1A2420', 200:'#26332D', 300:'#3A4A42', 400:'#9CA3AF', 500:'#A8B3AD', 600:'#C4CCC7', 700:'#D8DEDA', 800:'#E8ECEA', 900:'#F5F7F6', 950:'#0B1210' },
			amber: { 50:'#241D10', 100:'#2E2513', 200:'#4A3A18', 300:'#8A6D2F', 400:'#FBBF24', 500:'#F59E0B', 600:'#D97706', 700:'#FCD34D', 800:'#FDE68A', 900:'#FEF3C7', 950:'#1A1408' },
			orange: { 50:'#241D10', 100:'#2E2513', 200:'#4A3A18', 300:'#8A6D2F', 400:'#FBBF24', 500:'#F59E0B', 600:'#D97706', 700:'#FCD34D', 800:'#FDE68A', 900:'#FEF3C7', 950:'#1A1408' },
			emerald: { 50:'#0E241A', 100:'#123126', 200:'#1C4A36', 300:'#2F7A57', 400:'#34D399', 500:'#10B981', 600:'#00A86B', 700:'#059669', 800:'#6EE7B7', 900:'#A7F3D0', 950:'#071A12' },
			green: { 50:'#0E241A', 100:'#123126', 200:'#1C4A36', 300:'#2F7A57', 400:'#34D399', 500:'#10B981', 600:'#00A86B', 700:'#059669', 800:'#6EE7B7', 900:'#A7F3D0', 950:'#071A12' },
			sky: { 50:'#101E24', 100:'#16282F', 200:'#22414D', 300:'#356274', 400:'#38BDF8', 500:'#0EA5E9', 600:'#0284C7', 700:'#7DD3FC', 800:'#BAE6FD', 900:'#E0F2FE', 950:'#08141A' },
			cyan: { 50:'#101E24', 100:'#16282F', 200:'#22414D', 300:'#356274', 400:'#38BDF8', 500:'#0EA5E9', 600:'#0284C7', 700:'#7DD3FC', 800:'#BAE6FD', 900:'#E0F2FE', 950:'#08141A' },
			teal: { 50:'#0E241A', 100:'#123126', 200:'#1C4A36', 300:'#2F7A57', 400:'#34D399', 500:'#10B981', 600:'#00A86B', 700:'#059669', 800:'#6EE7B7', 900:'#A7F3D0', 950:'#071A12' },
			rose: { 50:'#2A1418', 100:'#381A20', 200:'#57262F', 300:'#8A3A47', 400:'#FB7185', 500:'#F43F5E', 600:'#E11D48', 700:'#FDA4AF', 800:'#FECDD3', 900:'#FFE4E6', 950:'#1C0A0E' },
			red: { 50:'#2A1418', 100:'#381A20', 200:'#57262F', 300:'#8A3A47', 400:'#FB7185', 500:'#F43F5E', 600:'#E11D48', 700:'#FDA4AF', 800:'#FECDD3', 900:'#FFE4E6', 950:'#1C0A0E' },
			pink: { 50:'#2A1418', 100:'#381A20', 200:'#57262F', 300:'#8A3A47', 400:'#FB7185', 500:'#F43F5E', 600:'#E11D48', 700:'#FDA4AF', 800:'#FECDD3', 900:'#FFE4E6', 950:'#1C0A0E' },
			blue: { 50:'#101E24', 100:'#16282F', 200:'#22414D', 300:'#356274', 400:'#38BDF8', 500:'#0EA5E9', 600:'#0284C7', 700:'#7DD3FC', 800:'#BAE6FD', 900:'#E0F2FE', 950:'#08141A' },
			yellow: { 50:'#241D10', 100:'#2E2513', 200:'#4A3A18', 300:'#8A6D2F', 400:'#FBBF24', 500:'#F59E0B', 600:'#D97706', 700:'#FCD34D', 800:'#FDE68A', 900:'#FEF3C7', 950:'#1A1408' },
			lime: { 50:'#0E241A', 100:'#123126', 200:'#1C4A36', 300:'#2F7A57', 400:'#34D399', 500:'#10B981', 600:'#00A86B', 700:'#059669', 800:'#6EE7B7', 900:'#A7F3D0', 950:'#071A12' },
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		boxShadow: {
			soft: '0 1px 2px rgba(0,0,0,.35), 0 8px 24px -12px rgba(0,0,0,.55)',
			lift: '0 2px 4px rgba(0,0,0,.4), 0 16px 32px -16px rgba(0,168,107,.35)',
		},
		backgroundImage: {
			'game-gradient': 'linear-gradient(135deg,#00A86B,#10B981)',
		},
		fontFamily: {
  			heading: ['var(--font-heading)'],
  			body: ['var(--font-body)'],
  			display: ['var(--font-display)'],
  			mono: ['var(--font-mono)']
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
