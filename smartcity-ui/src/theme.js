import { createTheme, alpha } from '@mui/material/styles'

const LIGHT_PRIMARY = '#4f46e5'
const LIGHT_SECONDARY = '#22d3ee'
const LIGHT_ACCENT = '#fbbf24'
const DARK_BG = '#050618'

export function getTheme(mode = 'light') {
  const isLight = mode === 'light'

  return createTheme({
    palette: {
      mode,
      primary: {
        main: LIGHT_PRIMARY,
        light: '#818cf8',
        dark: '#3730a3',
      },
      secondary: {
        main: LIGHT_SECONDARY,
        light: '#67e8f9',
        dark: '#0f9cb4',
      },
      success: {
        main: '#10b981',
      },
      warning: {
        main: LIGHT_ACCENT,
      },
      background: {
        default: isLight ? '#f5f7ff' : DARK_BG,
        paper: isLight ? '#ffffff' : '#0b1225',
      },
      text: {
        primary: isLight ? '#0b1225' : '#f8fafc',
        secondary: isLight ? '#475569' : '#cbd5f5',
      },
      divider: isLight ? alpha('#1e293b', 0.07) : alpha('#94a3b8', 0.12),
    },
    shape: {
      borderRadius: 18,
    },
    typography: {
      fontFamily: 'Inter, "Plus Jakarta Sans", "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      h1: { fontWeight: 800, letterSpacing: '-0.025em' },
      h2: { fontWeight: 700, letterSpacing: '-0.02em' },
      h3: { fontWeight: 700, letterSpacing: '-0.015em' },
      h4: { fontWeight: 600 },
      h5: { fontWeight: 600 },
      subtitle1: { fontWeight: 500 },
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0.2 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundImage: isLight
              ? `radial-gradient(circle at top, ${alpha('#818cf8', 0.18)} 0, rgba(255,255,255,0) 55%), radial-gradient(circle at 20% 90%, ${alpha('#22d3ee', 0.12)} 0, rgba(255,255,255,0) 60%)`
              : `linear-gradient(180deg, ${alpha('#111b3d', 0.88)} 0%, rgba(3,7,18,0.92) 60%)`,
          },
        },
      },
      MuiPaper: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            borderRadius: 24,
            boxShadow: isLight
              ? '0 28px 60px rgba(79, 70, 229, 0.09)'
              : '0 32px 68px rgba(15, 23, 42, 0.45)',
            border: `1px solid ${alpha(isLight ? LIGHT_PRIMARY : '#818cf8', 0.1)}`,
          },
        },
      },
      MuiAppBar: {
        defaultProps: { color: 'transparent' },
        styleOverrides: {
          root: {
            boxShadow: 'none',
            borderBottom: `1px solid ${alpha(LIGHT_PRIMARY, isLight ? 0.14 : 0.22)}`,
            backgroundImage: isLight
              ? 'linear-gradient(90deg, rgba(255,255,255,0.9), rgba(245,247,255,0.82))'
              : 'linear-gradient(90deg, rgba(9,12,22,0.95), rgba(22,28,45,0.75))',
            backdropFilter: 'blur(14px)',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: ({ ownerState, theme }) => ({
            borderRadius: 999,
            paddingInline: 22,
            paddingBlock: 10,
            fontWeight: 600,
            ...(ownerState.variant === 'contained' && {
              boxShadow: `0 18px 36px ${alpha(theme.palette.primary.main, 0.28)}`,
              backgroundImage: `linear-gradient(135deg, ${theme.palette.primary.main}, ${alpha(LIGHT_SECONDARY, 0.8)})`,
              color: '#ffffff',
              '&:hover': {
                backgroundImage: `linear-gradient(135deg, ${alpha(theme.palette.primary.dark, 0.95)}, ${theme.palette.primary.main})`,
              },
            }),
            ...(ownerState.variant === 'outlined' && {
              borderColor: alpha(theme.palette.primary.main, 0.28),
              '&:hover': {
                borderColor: alpha(theme.palette.primary.main, 0.5),
                backgroundColor: alpha(theme.palette.primary.main, 0.04),
              },
            }),
          }),
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 14,
            transition: 'background .28s ease, transform .18s ease',
            '&:hover': {
              transform: 'translateX(6px)',
            },
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            borderRadius: 12,
            padding: '8px 12px',
            fontSize: 12,
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 24,
            border: `1px solid ${alpha('#1d4ed8', isLight ? 0.12 : 0.18)}`,
            boxShadow: isLight
              ? '0 18px 48px rgba(15, 23, 42, 0.12)'
              : '0 24px 60px rgba(8, 47, 73, 0.35)',
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 999,
            fontWeight: 600,
            letterSpacing: 0.2,
            backgroundColor: alpha(LIGHT_PRIMARY, isLight ? 0.1 : 0.24),
            color: isLight ? '#3730a3' : '#c7d2fe',
          },
        },
      },
    },
  })
}
