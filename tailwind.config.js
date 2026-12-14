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
			// Calm cooling palette (ui-redesign-calm): legacy colour names
			// remapped to deep-sea teal / mist / sand / sage / clay so every
			// screen harmonises without touching component logic.
			indigo: { 50:'#EEF6F6', 100:'#D9ECEB', 200:'#B3D9D7', 300:'#7FBDBA', 400:'#3E9691', 500:'#17736F', 600:'#0E5A5A', 700:'#0B4848', 800:'#093A3B', 900:'#072E2F', 950:'#041F20' },
			violet: { 50:'#F0F7F5', 100:'#DDEEE8', 200:'#B9DCD1', 300:'#8AC2B2', 400:'#54A18D', 500:'#2E826E', 600:'#1E6B5A', 700:'#195747', 800:'#15463A', 900:'#11382F', 950:'#08211B' },
			purple: { 50:'#EEF6F6', 100:'#D9ECEB', 200:'#B3D9D7', 300:'#7FBDBA', 400:'#3E9691', 500:'#17736F', 600:'#0E5A5A', 700:'#0B4848', 800:'#093A3B', 900:'#072E2F', 950:'#041F20' },
			fuchsia: { 50:'#F0F7F5', 100:'#DDEEE8', 200:'#B9DCD1', 300:'#8AC2B2', 400:'#54A18D', 500:'#2E826E', 600:'#1E6B5A', 700:'#195747', 800:'#15463A', 900:'#11382F', 950:'#08211B' },
			slate: { 50:'#F2F7F7', 100:'#E6EFEF', 200:'#D3E0E0', 300:'#AEC4C4', 400:'#7E979A', 500:'#5C767B', 600:'#465E63', 700:'#374B50', 800:'#24363B', 900:'#16262B', 950:'#0C1A1E' },
			gray: { 50:'#F2F7F7', 100:'#E6EFEF', 200:'#D3E0E0', 300:'#AEC4C4', 400:'#7E979A', 500:'#5C767B', 600:'#465E63', 700:'#374B50', 800:'#24363B', 900:'#16262B', 950:'#0C1A1E' },
			amber: { 50:'#FBF3E4', 100:'#F6E5C3', 200:'#EFD29A', 300:'#E3B96B', 400:'#D49F42', 500:'#B97F26', 600:'#96631B', 700:'#774D16', 800:'#5C3D15', 900:'#46300F', 950:'#2E1F08' },
			orange: { 50:'#FBF1E6', 100:'#F6DFC4', 200:'#EFC79A', 300:'#E2A96B', 400:'#D18A42', 500:'#B36C26', 600:'#8F551B', 700:'#734316', 800:'#5A3615', 900:'#44290F', 950:'#2C1A08' },
			emerald: { 50:'#EDF7F0', 100:'#D6EDDD', 200:'#AEDCBB', 300:'#7CC491', 400:'#47A566', 500:'#2C8550', 600:'#1F6B40', 700:'#1A5634', 800:'#16452B', 900:'#123824', 950:'#081F12' },
			green: { 50:'#EDF7F0', 100:'#D6EDDD', 200:'#AEDCBB', 300:'#7CC491', 400:'#47A566', 500:'#2C8550', 600:'#1F6B40', 700:'#1A5634', 800:'#16452B', 900:'#123824', 950:'#081F12' },
			sky: { 50:'#EDF6F8', 100:'#D7EBF0', 200:'#AFD6E0', 300:'#7AB8C9', 400:'#4A94AB', 500:'#2E758D', 600:'#1F5D72', 700:'#1B4A5B', 800:'#173D4A', 900:'#14323D', 950:'#081E26' },
			cyan: { 50:'#EAF6F6', 100:'#CFEBEB', 200:'#A3D8D6', 300:'#6FBDB9', 400:'#3D9B96', 500:'#1F7E79', 600:'#17665F', 700:'#14524D', 800:'#113F3C', 900:'#0E3331', 950:'#06201E' },
			teal: { 50:'#EAF6F2', 100:'#CFEDE2', 200:'#A3DBC6', 300:'#6FC2A2', 400:'#3DA07E', 500:'#1E8462', 600:'#16704F', 700:'#145A40', 800:'#114734', 900:'#0E3A2B', 950:'#062218' },
			rose: { 50:'#FBF0EE', 100:'#F6DDD8', 200:'#EDBDB3', 300:'#DF9687', 400:'#CD6B57', 500:'#B44A38', 600:'#97382A', 700:'#7B2E23', 800:'#61261E', 900:'#4E201A', 950:'#2E120D' },
			red: { 50:'#FBF0EE', 100:'#F6DDD8', 200:'#EDBDB3', 300:'#DF9687', 400:'#CD6B57', 500:'#B44A38', 600:'#97382A', 700:'#7B2E23', 800:'#61261E', 900:'#4E201A', 950:'#2E120D' },
			pink: { 50:'#FBF0EE', 100:'#F6DDD8', 200:'#EDBDB3', 300:'#DF9687', 400:'#CD6B57', 500:'#B44A38', 600:'#97382A', 700:'#7B2E23', 800:'#61261E', 900:'#4E201A', 950:'#2E120D' },
			blue: { 50:'#EDF4F8', 100:'#D7E6F0', 200:'#AFCCE0', 300:'#7AABC9', 400:'#4A86AB', 500:'#2E688D', 600:'#1F5272', 700:'#1B425B', 800:'#17364A', 900:'#142E3D', 950:'#081A26' },
			yellow: { 50:'#FBF6E4', 100:'#F6ECC3', 200:'#EFE09A', 300:'#E3CE6B', 400:'#D4B442', 500:'#B39626', 600:'#96801B', 700:'#776616', 800:'#5C5015', 900:'#463E0F', 950:'#2E2808' },
			lime: { 50:'#F2F7EA', 100:'#E2EECF', 200:'#C6DCA3', 300:'#A2C26F', 400:'#7CA03D', 500:'#5E841E', 600:'#4A6B16', 700:'#3C5714', 800:'#304711', 900:'#273A0E', 950:'#162206' },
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
			soft: '0 1px 2px rgba(14,90,90,.06), 0 8px 24px -12px rgba(14,90,90,.18)',
			lift: '0 2px 4px rgba(14,90,90,.08), 0 16px 32px -16px rgba(14,90,90,.28)',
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
