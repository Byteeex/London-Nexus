import React from 'react'
import {
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  CssBaseline,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import MenuIcon from '@mui/icons-material/Menu'
import PersonOutlineIcon from '@mui/icons-material/PersonOutline'
import LogoutIcon from '@mui/icons-material/Logout'
import { alpha } from '@mui/material/styles'
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom'

export default function Layout({
  children,
  onToggleTheme,
  user,
  onAvatarClick,
  onLogin = () => {},
  onSignup = () => {},
  onLogout = () => {},
}) {
  const theme = useTheme()
  const isMdUp = useMediaQuery(theme.breakpoints.up('md'))
  const location = useLocation()
  const navigate = useNavigate()
  const [userMenuAnchor, setUserMenuAnchor] = React.useState(null)
  const [navAnchor, setNavAnchor] = React.useState(null)

  const navItems = React.useMemo(() => {
    const base = [
      { to: '/', label: 'Pulse' },
      { to: '/tourism', label: 'Experiences' },
      { to: '/student', label: 'Academia' },
      { to: '/jobs', label: 'Talent' },
      { to: '/transport', label: 'Mobility' },
      { to: '/business', label: 'Commerce' },
      { to: '/admin', label: 'Admin' },
      { to: '/uploads', label: 'Assets' },
    ]
    if (user?.role !== 'admin') {
      return base.filter((item) => item.to !== '/admin')
    }
    return base
  }, [user])

  const isActive = React.useCallback(
    (path) => {
      if (path === '/') return location.pathname === '/'
      return location.pathname.startsWith(path)
    },
    [location.pathname],
  )

  const handleNavClick = (to) => {
    navigate(to)
    setNavAnchor(null)
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: theme.palette.mode === 'light'
          ? `radial-gradient(circle at 20% 0%, ${alpha('#c7d2fe', 0.55)} 0%, transparent 48%),` +
            `radial-gradient(circle at 80% -10%, ${alpha('#a5f3fc', 0.35)} 0%, transparent 42%),` +
            '#f4f6ff'
          : `radial-gradient(circle at 10% -10%, ${alpha('#1e40af', 0.45)} 0%, transparent 45%),` +
            `linear-gradient(180deg, #020617 0%, #0f172a 55%, #111827 100%)`,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <CssBaseline />

      <Box
        component='header'
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          borderBottom: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.1 : 0.25)}`,
          background:
            theme.palette.mode === 'light'
              ? alpha('#ffffff', 0.82)
              : alpha('#030712', 0.82),
          backdropFilter: 'blur(18px)',
        }}
      >
        <Container
          maxWidth='xl'
          sx={{
            py: { xs: 1.8, md: 2.4 },
            display: 'flex',
            alignItems: 'center',
            gap: { xs: 2, md: 3 },
          }}
        >
          <Box
            component={RouterLink}
            to='/'
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.4,
              textDecoration: 'none',
              color: 'inherit',
            }}
          >
            <LogoMark size={isMdUp ? 42 : 34} />
            <Box sx={{ lineHeight: 1 }}>
              <Typography variant='subtitle1' sx={{ fontWeight: 800, letterSpacing: 0.4 }}>
                London Nexus
              </Typography>
              <Typography variant='caption' sx={{ letterSpacing: 1.2, textTransform: 'uppercase', color: 'text.secondary' }}>
                Urban OS
              </Typography>
            </Box>
          </Box>

          {isMdUp ? (
            <Stack direction='row' spacing={1.2} sx={{ flex: 1 }}>
              {navItems.map((item) => {
                const active = isActive(item.to)
                return (
                  <Button
                    key={item.to}
                    component={RouterLink}
                    to={item.to}
                    variant={active ? 'contained' : 'text'}
                    color={active ? 'primary' : 'inherit'}
                    sx={{
                      borderRadius: 999,
                      px: 2.4,
                      fontWeight: active ? 700 : 500,
                      color: active ? undefined : 'text.secondary',
                      backdropFilter: active ? 'blur(6px)' : undefined,
                      '&:hover': {
                        backgroundColor: active
                          ? undefined
                          : alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.12 : 0.2),
                      },
                    }}
                  >
                    {item.label}
                  </Button>
                )
              })}
            </Stack>
          ) : (
            <IconButton
              aria-label='Open navigation'
              onClick={(event) => setNavAnchor(event.currentTarget)}
              sx={{ color: 'text.primary', ml: 'auto' }}
            >
              <MenuIcon />
            </IconButton>
          )}

          <Stack direction='row' spacing={1.2} alignItems='center'>
            <Tooltip title='Toggle light or dark mode'>
              <IconButton onClick={onToggleTheme} aria-label='Toggle theme' size='small' sx={{ color: 'text.primary' }}>
                <Box
                  sx={{
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    bgcolor: theme.palette.primary.main,
                    boxShadow: `0 0 0 4px ${alpha(theme.palette.primary.main, 0.2)}`,
                  }}
                />
              </IconButton>
            </Tooltip>

            {user ? (
              <>
                <IconButton onClick={(event) => setUserMenuAnchor(event.currentTarget)} sx={{ p: 0.4 }}>
                  {user.avatarUrl ? (
                    <Avatar src={user.avatarUrl} sx={{ width: 38, height: 38 }} />
                  ) : (
                    <Avatar sx={{ width: 38, height: 38 }}>{(user.name || user.email || 'U')[0]}</Avatar>
                  )}
                </IconButton>
                <Menu
                  anchorEl={userMenuAnchor}
                  open={Boolean(userMenuAnchor)}
                  onClose={() => setUserMenuAnchor(null)}
                  anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                  transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                >
                  <MenuItem disabled sx={{ display: 'block', maxWidth: 220 }}>
                    <Typography fontWeight={700} noWrap>
                      {user.name || user.email}
                    </Typography>
                    {user.email && (
                      <Typography variant='body2' color='text.secondary' noWrap>
                        {user.email}
                      </Typography>
                    )}
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      setUserMenuAnchor(null)
                      onAvatarClick?.()
                    }}
                  >
                    <PersonOutlineIcon fontSize='small' style={{ marginRight: 8 }} />
                    Profile & avatar
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      setUserMenuAnchor(null)
                      onLogout?.()
                    }}
                  >
                    <LogoutIcon fontSize='small' style={{ marginRight: 8 }} />
                    Log out
                  </MenuItem>
                </Menu>
              </>
            ) : (
              <Stack direction='row' spacing={1}>
                <Button size='small' color='inherit' onClick={onLogin}>
                  Log in
                </Button>
                <Button size='small' variant='contained' onClick={onSignup}>
                  Sign up
                </Button>
              </Stack>
            )}
          </Stack>
        </Container>
      </Box>

      <Menu anchorEl={navAnchor} open={Boolean(navAnchor)} onClose={() => setNavAnchor(null)}>
        {navItems.map((item) => (
          <MenuItem key={item.to} onClick={() => handleNavClick(item.to)}>
            {item.label}
          </MenuItem>
        ))}
      </Menu>

      <Box component='main' sx={{ flex: 1, display: 'flex' }}>
        <Container
          maxWidth='xl'
          sx={{
            py: { xs: 4, md: 6 },
            px: { xs: 2.4, md: 3 },
            width: '100%',
          }}
        >
          {children}
        </Container>
      </Box>

      <Box
        component='footer'
        sx={{
          mt: 'auto',
          py: { xs: 4, md: 6 },
          borderTop: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.08 : 0.18)}`,
          background: theme.palette.mode === 'light' ? alpha('#ffffff', 0.72) : alpha('#020617', 0.85),
          backdropFilter: 'blur(14px)',
        }}
      >
        <Container maxWidth='xl'>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={{ xs: 2, md: 4 }} alignItems={{ xs: 'flex-start', md: 'center' }}>
            <Stack spacing={0.6}>
              <Typography variant='subtitle2' sx={{ letterSpacing: 0.6 }}>
                London Nexus
              </Typography>
              <Typography variant='body2' color='text.secondary'>
                A living atlas for decision makers in the capital. Built for demos, briefings, and on-the-go ops.
              </Typography>
            </Stack>
            <Box sx={{ flex: 1 }} />
            <Stack direction='row' spacing={1} flexWrap='wrap' useFlexGap>
              {navItems.map((item) => (
                <Chip
                  key={'footer-' + item.to}
                  label={item.label}
                  component={RouterLink}
                  to={item.to}
                  clickable
                  sx={{
                    borderRadius: 999,
                    backgroundColor: alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.1 : 0.22),
                    color: theme.palette.mode === 'light' ? theme.palette.primary.dark : theme.palette.secondary.light,
                  }}
                />
              ))}
            </Stack>
          </Stack>
        </Container>
      </Box>
    </Box>
  )
}

function LogoMark({ size = 42 }) {
  const theme = useTheme()
  return (
    <Box
      sx={{
        width: size,
        height: size,
        borderRadius: '32% 68% 48% 52%',
        background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.92)}, ${alpha(theme.palette.secondary.main, 0.88)})`,
        position: 'relative',
        overflow: 'hidden',
        boxShadow: `0 18px 42px ${alpha(theme.palette.primary.main, 0.38)}`,
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: size * 0.18,
          borderRadius: '50%',
          background: alpha('#ffffff', 0.9),
          boxShadow: `0 0 18px ${alpha('#ffffff', 0.4)}`,
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          inset: size * 0.32,
          borderRadius: '46% 54% 58% 42%',
          background: alpha(theme.palette.primary.dark, 0.55),
          filter: 'blur(1px)',
        }}
      />
    </Box>
  )
}

