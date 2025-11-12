import React from 'react'
import { ThemeProvider } from '@mui/material/styles'
import { Routes, Route, Navigate, useNavigate, Link as RouterLink } from 'react-router-dom'
import { alpha } from '@mui/material/styles'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
  Switch,
  useTheme,
} from '@mui/material'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import CheckCircleIcon from '@mui/icons-material/CheckCircleOutline'
import StorefrontIcon from '@mui/icons-material/Storefront'
import ExploreIcon from '@mui/icons-material/Explore'
import UpdateIcon from '@mui/icons-material/Update'
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined'
import LibraryBooksIcon from '@mui/icons-material/LibraryBooks'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import MergeIcon from '@mui/icons-material/Merge'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
import BusinessCenterIcon from '@mui/icons-material/BusinessCenter'
import NewspaperIcon from '@mui/icons-material/Newspaper'
import AutorenewIcon from '@mui/icons-material/Autorenew'
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn'
import CloudUploadIcon from '@mui/icons-material/CloudUpload'
import ScheduleIcon from '@mui/icons-material/Schedule'
import LinkIcon from '@mui/icons-material/Link'
import ShieldIcon from '@mui/icons-material/Shield'
import MilitaryTechIcon from '@mui/icons-material/MilitaryTech'
import StarOutlineIcon from '@mui/icons-material/StarOutline'
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents'
import WorkspacePremiumIcon from '@mui/icons-material/WorkspacePremium'
import DiamondIcon from '@mui/icons-material/Diamond'
import ForestIcon from '@mui/icons-material/Forest'
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment'
import ExploreOffIcon from '@mui/icons-material/ExploreOff'
import Layout from './components/Layout'
import ResultCard from './components/ResultCard'
import { getTheme } from './theme'
import { API_BASE, fetchJSON, authFetchJSON } from './api'
import { motion } from 'framer-motion'

const useLocal = (key, fallback = null) => {
  const [value, setValue] = React.useState(() => {
    try {
      const stored = localStorage.getItem(key)
      return stored !== null ? JSON.parse(stored) : fallback
    } catch {
      return fallback
    }
  })

  React.useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* ignore quota/storage errors */
    }
  }, [key, value])

  return [value, setValue]
}

const TOUR_POINTS_PER_APPROVAL = 120

const UNRANKED_RANK = {
  title: 'Unranked',
  minPoints: 0,
  icon: ExploreOffIcon,
  accent: '#94a3b8',
}

const TOUR_RANKS = [
  { minPoints: 120, title: 'Iron', icon: ShieldIcon, accent: '#a8a29e' },
  { minPoints: 360, title: 'Bronze', icon: MilitaryTechIcon, accent: '#b36b3d' },
  { minPoints: 720, title: 'Silver', icon: StarOutlineIcon, accent: '#cbd5f5' },
  { minPoints: 1080, title: 'Gold', icon: EmojiEventsIcon, accent: '#fbbf24' },
  { minPoints: 1560, title: 'Platinium', icon: WorkspacePremiumIcon, accent: '#a5f3fc' },
  { minPoints: 2040, title: 'Diamond', icon: DiamondIcon, accent: '#67e8f9' },
  { minPoints: 2640, title: 'Emerald', icon: ForestIcon, accent: '#34d399' },
  { minPoints: 3360, title: 'Immortal', icon: LocalFireDepartmentIcon, accent: '#f87171' },
]

const EMPTY_TOUR_TOTALS = {
  totalPoints: 0,
  approved: 0,
  pending: 0,
  rejected: 0,
  submissions: 0,
}

const INITIAL_TOUR_PROGRESS = {
  visits: [],
  achievements: [],
  totals: EMPTY_TOUR_TOTALS,
}

const ensureTourProgress = (value) => {
  if (!value || typeof value !== 'object') return INITIAL_TOUR_PROGRESS
  const visits = Array.isArray(value.visits) ? value.visits : []
  const achievements = Array.isArray(value.achievements) ? value.achievements : []
  const totals =
    value && typeof value.totals === 'object'
      ? { ...EMPTY_TOUR_TOTALS, ...value.totals }
      : { ...EMPTY_TOUR_TOTALS }
  return { ...INITIAL_TOUR_PROGRESS, ...value, visits, achievements, totals }
}

const summarizeTourProgress = (value) => {
  const safe = ensureTourProgress(value)
  const visits = safe.visits
  const approvedVisits = visits.filter((visit) => visit.status === 'approved')
  const pendingVisits = visits.filter((visit) => visit.status === 'pending')
  const rejectedVisits = visits.filter((visit) => visit.status === 'rejected')
  const totalPoints =
    typeof safe.totals?.totalPoints === 'number'
      ? safe.totals.totalPoints
      : approvedVisits.reduce(
          (sum, visit) => sum + (typeof visit.points === 'number' ? visit.points : TOUR_POINTS_PER_APPROVAL),
          0,
        )
  return { safe, visits, approvedVisits, pendingVisits, rejectedVisits, totalPoints }
}

const deriveRankState = (totalPoints) => {
  const orderedRanks = [...TOUR_RANKS].sort((a, b) => a.minPoints - b.minPoints)
  let currentRank = UNRANKED_RANK
  let nextRank = null
  for (const rank of orderedRanks) {
    if (totalPoints >= rank.minPoints) {
      currentRank = rank
    } else {
      nextRank = rank
      break
    }
  }
  if (!nextRank) {
    return {
      currentRank,
      nextRank: null,
      nextRankProgress: 100,
      pointsToNextRank: 0,
    }
  }
  const currentMin = currentRank === UNRANKED_RANK ? 0 : currentRank.minPoints
  const bracketSpan = nextRank.minPoints - currentMin || TOUR_POINTS_PER_APPROVAL
  const progressWithinTier = Math.min(
    100,
    Math.round(((totalPoints - currentMin) / bracketSpan) * 100),
  )
  const remaining = Math.max(0, nextRank.minPoints - totalPoints)
  return {
    currentRank,
    nextRank,
    nextRankProgress: progressWithinTier,
    pointsToNextRank: remaining,
  }
}

export default function App() {
  const [mode, setMode] = useLocal('smartcity:mode', 'light')
  const [user, setUser] = useLocal('smartcity:user', null)
  const [tourProgressMine, setTourProgressMine] = React.useState(INITIAL_TOUR_PROGRESS)
  const [tourProgressPending, setTourProgressPending] = React.useState(INITIAL_TOUR_PROGRESS)
  const [tourMineLoading, setTourMineLoading] = React.useState(false)
  const [tourPendingLoading, setTourPendingLoading] = React.useState(false)
  const [avatarOpen, setAvatarOpen] = React.useState(false)
  const theme = React.useMemo(() => getTheme(mode), [mode])
  const navigate = useNavigate()

  const handleLogout = React.useCallback(() => {
    localStorage.removeItem('smartcity:token')
    localStorage.removeItem('smartcity:user')
    setUser(null)
    setTourProgressMine(INITIAL_TOUR_PROGRESS)
    setTourProgressPending(INITIAL_TOUR_PROGRESS)
    setAvatarOpen(false)
    navigate('/login', { replace: true })
  }, [navigate, setUser])

  React.useEffect(() => {
    const token = localStorage.getItem('smartcity:token')
    if (!token) return
    let cancelled = false
    authFetchJSON('/api/auth/me')
      .then((data) => {
        if (cancelled) return
        if (data?.user) {
          setUser({
            id: data.user.id,
            name: data.user.name,
            email: data.user.email,
            role: data.user.role || 'user',
            avatarUrl: data.user.avatar_url || null,
          })
        }
      })
      .catch(() => {
        /* silent */
      })
    return () => {
      cancelled = true
    }
  }, [setUser])

  const refreshTourMine = React.useCallback(async () => {
    if (!user?.id) {
      setTourProgressMine(INITIAL_TOUR_PROGRESS)
      return
    }
    setTourMineLoading(true)
    try {
      const data = await authFetchJSON('/api/tourism/progress?scope=mine')
      setTourProgressMine(ensureTourProgress(data))
    } catch (err) {
      setTourProgressMine(INITIAL_TOUR_PROGRESS)
    } finally {
      setTourMineLoading(false)
    }
  }, [user])

  const refreshTourPending = React.useCallback(async () => {
    if (!user?.id || user.role !== 'admin') {
      setTourProgressPending(INITIAL_TOUR_PROGRESS)
      return
    }
    setTourPendingLoading(true)
    try {
      const data = await authFetchJSON('/api/tourism/progress?scope=pending')
      setTourProgressPending(ensureTourProgress(data))
    } catch (err) {
      setTourProgressPending(INITIAL_TOUR_PROGRESS)
    } finally {
      setTourPendingLoading(false)
    }
  }, [user])

  React.useEffect(() => {
    if (user?.id) {
      refreshTourMine()
      if (user.role === 'admin') {
        refreshTourPending()
      } else {
        setTourProgressPending(INITIAL_TOUR_PROGRESS)
      }
    } else {
      setTourProgressMine(INITIAL_TOUR_PROGRESS)
      setTourProgressPending(INITIAL_TOUR_PROGRESS)
    }
  }, [user, refreshTourMine, refreshTourPending])

  return (
    <ThemeProvider theme={theme}>
      <Layout
        onToggleTheme={() => setMode((curr) => (curr === 'light' ? 'dark' : 'light'))}
        user={user}
        onAvatarClick={() => setAvatarOpen(true)}
        onLogin={() => navigate('/login')}
        onSignup={() => navigate('/signup')}
        onLogout={handleLogout}
      >
        <Routes>
          <Route path='/' element={<Home tourProgress={tourProgressMine} loading={tourMineLoading} />} />
          <Route
            path='/tourism'
            element={
              <Tourism
                user={user}
                progress={tourProgressMine}
                loading={tourMineLoading}
                onRefresh={refreshTourMine}
              />
            }
          />
          <Route path='/student' element={<Student />} />
          <Route path='/jobs' element={<Jobs />} />
          <Route path='/business' element={<Business />} />
          <Route path='/transport' element={<Transport />} />
          <Route
            path='/admin'
            element={
              user?.role === 'admin' ? (
                <Admin
                  pendingProgress={tourProgressPending}
                  pendingLoading={tourPendingLoading}
                  onRefreshPending={refreshTourPending}
                  onRefreshMine={refreshTourMine}
                />
              ) : user ? (
                <Navigate to='/' replace />
              ) : (
                <Navigate to='/login' replace />
              )
            }
          />
          <Route path='/uploads' element={<Uploads />} />
          <Route path='/login' element={<Login />} />
          <Route path='/signup' element={<Signup />} />
        </Routes>
      </Layout>
      <AvatarDialog open={avatarOpen} onClose={() => setAvatarOpen(false)} onSaved={(updated) => setUser(updated)} />
    </ThemeProvider>
  )
}

const imageHero = '/images/london1.jpg'
const imageNight = '/images/london3.jpg'

function Home({ tourProgress }) {
  const theme = useTheme()
  const tourSummary = React.useMemo(() => summarizeTourProgress(tourProgress), [tourProgress])
  const { totalPoints } = tourSummary
  const { currentRank, nextRank, pointsToNextRank } = React.useMemo(
    () => deriveRankState(totalPoints),
    [totalPoints],
  )
  const RankIcon = currentRank.icon || UNRANKED_RANK.icon
  const rankAccent = currentRank.accent || UNRANKED_RANK.accent
  const nextRankMessage = nextRank ? `${pointsToNextRank} pts to ${nextRank.title}` : 'Top rank unlocked'

  const stats = [
    { label: 'Live borough signals', value: '120+' },
    { label: 'Dataset latency', value: '< 3 min' },
    { label: 'Stakeholder approval', value: '98%' },
  ]

  const modules = [
    {
      title: 'Tourism pulse',
      description: 'Surface culture, hospitality, and experience signals with postcode-level clarity.',
      to: '/tourism',
      icon: <AutoAwesomeIcon fontSize='small' />,
    },
    {
      title: 'Talent pipeline',
      description: 'Blend university reach and graduate outcomes to forecast your hiring supply.',
      to: '/student',
      icon: <SchoolOutlinedIcon fontSize='small' />,
    },
    {
      title: 'Business outlook',
      description: "Track sentiment, relocations, and breaking headlines that shift London's economy.",
      to: '/business',
      icon: <TrendingUpIcon fontSize='small' />,
    },
    {
      title: 'Job radar',
      description: 'Merge remote-friendly and on-site listings to spot opportunity gaps before they open.',
      to: '/jobs',
      icon: <BusinessCenterIcon fontSize='small' />,
    },
    {
      title: 'Mobility map',
      description: 'Combine transit options with nearby hospitality and commerce layers on a live map.',
      to: '/transport',
      icon: <MergeIcon fontSize='small' />,
    },
  ]

  const takeaways = [
    {
      title: 'Adaptive command surfaces',
      description: 'The interface flows from pocket devices to 4K war rooms without losing hierarchy or clarity.',
    },
    {
      title: 'Live datasets woven together',
      description: 'Tourism, jobs, business, and student feeds are orchestrated in the background for instant context.',
    },
    {
      title: 'Role-aware access guardrails',
      description: 'Analysts explore safely while admin tooling, uploads, and avatar settings stay behind secure flows.',
    },
  ]

  return (
    <Stack spacing={{ xs: 7, md: 10 }}>
      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: { xs: 4, md: 6 },
          px: { xs: 3.2, sm: 4.2, md: 6 },
          py: { xs: 5.5, md: 8.5 },
          display: 'grid',
          gap: { xs: 5, md: 7 },
          color: theme.palette.mode === 'light' ? '#0b1220' : '#f8fafc',
          background: theme.palette.mode === 'light'
            ? `linear-gradient(120deg, ${alpha(theme.palette.primary.light, 0.32)} 0%, ${alpha('#eef2ff', 0.88)} 48%, #ffffff 100%)`
            : `linear-gradient(115deg, ${alpha('#111b2f', 0.78)} 0%, ${alpha('#020817', 0.92)} 58%)`,
          boxShadow:
            theme.palette.mode === 'light'
              ? `0 55px 90px ${alpha(theme.palette.primary.main, 0.22)}`
              : `0 55px 90px ${alpha(theme.palette.primary.dark, 0.28)}`,
          '&::before': {
            content: '""',
            position: 'absolute',
            top: -160,
            right: -120,
            width: 420,
            height: 420,
            background: `radial-gradient(circle, ${alpha(theme.palette.secondary.main, 0.35)} 0%, transparent 65%)`,
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            background: theme.palette.mode === 'light'
              ? `linear-gradient(180deg, transparent 0%, ${alpha('#ffffff', 0.2)} 65%, transparent 100%)`
              : `linear-gradient(220deg, transparent 0%, ${alpha('#0f172a', 0.45)} 60%, transparent 100%)`,
          },
        }}
      >
        <Grid container spacing={{ xs: 5, md: 6 }} alignItems='center'>
          <Grid item xs={12} md={6}>
            <Stack spacing={{ xs: 3, md: 4 }} sx={{ position: 'relative', zIndex: 1 }}>
              <Chip
                label='Command Fabric v2'
                sx={{
                  width: 'fit-content',
                  px: 2.4,
                  py: 0.5,
                  fontWeight: 600,
                  letterSpacing: 0.5,
                  borderRadius: 20,
                  bgcolor: alpha(theme.palette.secondary.main, theme.palette.mode === 'light' ? 0.15 : 0.28),
                  color: theme.palette.mode === 'light' ? theme.palette.secondary.dark : theme.palette.secondary.light,
                  boxShadow: `0 12px 25px ${alpha(theme.palette.secondary.main, 0.28)}`,
                }}
              />
              <Stack spacing={2}>
                <Typography variant='h2' fontWeight={800} sx={{ lineHeight: 1.05 }}>
                  Command London like a living story board.
                </Typography>
                <Typography variant='body1' sx={{ maxWidth: 520, color: alpha(theme.palette.text.primary, 0.8) }}>
                  London Nexus braids real-time feeds into a cinematic overview. Sweep between boroughs, datasets, and
                  teams in seconds - no dashboards, just narrative flow.
                </Typography>
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', sm: 'center' }}>
                <Button
                  component={RouterLink}
                  to='/business'
                  variant='contained'
                  endIcon={<ArrowForwardIcon />}
                  sx={{
                    minWidth: 210,
                    borderRadius: 999,
                    px: 3,
                    py: 1.4,
                    textTransform: 'none',
                    fontSize: 16,
                  }}
                >
                  Enter command hub
                </Button>
                <Button
                  component={RouterLink}
                  to='/transport'
                  variant='outlined'
                  color='inherit'
                  sx={{
                    borderRadius: 999,
                    px: 3,
                    py: 1.4,
                    textTransform: 'none',
                    fontSize: 16,
                    borderColor: alpha(theme.palette.text.primary, 0.35),
                  }}
                >
                  Preview mobility map
                </Button>
              </Stack>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={{ xs: 1.6, sm: 2.2 }}
                useFlexGap
                flexWrap='wrap'
              >
                <Box
                  sx={{
                    px: { xs: 2.6, md: 3 },
                    py: { xs: 1.8, md: 2 },
                    borderRadius: 3,
                    minWidth: { xs: '100%', sm: 220 },
                    display: 'grid',
                    gap: 1,
                    background: (theme) =>
                      theme.palette.mode === 'light'
                        ? `linear-gradient(135deg, ${alpha(rankAccent, 0.35)}, rgba(255,255,255,0.95))`
                        : `linear-gradient(135deg, ${alpha(rankAccent, 0.45)}, rgba(15,23,42,0.75))`,
                    border: (theme) => `1px solid ${alpha(rankAccent, theme.palette.mode === 'light' ? 0.55 : 0.7)}`,
                    boxShadow: (theme) => `0 18px 42px ${alpha(rankAccent, theme.palette.mode === 'light' ? 0.28 : 0.35)}`,
                  }}
                >
                  <Typography variant='overline' sx={{ letterSpacing: 0.6, opacity: 0.75 }}>
                    Explorer rank
                  </Typography>
                  <Stack direction='row' spacing={1.4} alignItems='center'>
                    <Avatar
                      variant='rounded'
                      sx={{
                        width: 48,
                        height: 48,
                        borderRadius: 14,
                        backgroundColor: (theme) => alpha(rankAccent, theme.palette.mode === 'light' ? 0.35 : 0.55),
                        color: (theme) =>
                          theme.palette.mode === 'light' ? theme.palette.common.black : theme.palette.common.white,
                        border: (theme) => `1px solid ${alpha(rankAccent, theme.palette.mode === 'light' ? 0.6 : 0.75)}`,
                      }}
                    >
                      <RankIcon fontSize='medium' />
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant='subtitle1' fontWeight={700}>
                        {currentRank.title}
                      </Typography>
                      <Typography variant='caption' color='text.secondary' sx={{ display: 'block' }}>
                        {nextRankMessage}
                      </Typography>
                    </Box>
                    <Box sx={{ ml: 'auto', textAlign: 'right' }}>
                      <Typography variant='h6' fontWeight={800}>
                        {totalPoints} pts
                      </Typography>
                      <Typography variant='caption' color='text.secondary'>
                        Lifetime
                      </Typography>
                    </Box>
                  </Stack>
                </Box>
                {stats.map((stat) => (
                  <Box
                    key={stat.label}
                    sx={{
                      px: { xs: 2.4, md: 3 },
                      py: { xs: 1.6, md: 1.8 },
                      borderRadius: 3,
                      background: alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.12 : 0.22),
                      border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.28 : 0.38)}`,
                      backdropFilter: 'blur(14px)',
                      minWidth: { xs: '100%', sm: 168 },
                    }}
                  >
                    <Typography variant='h4' fontWeight={800}>
                      {stat.value}
                    </Typography>
                    <Typography
                      variant='caption'
                      sx={{
                        letterSpacing: 0.6,
                        textTransform: 'uppercase',
                        color: alpha(theme.palette.text.primary, 0.62),
                      }}
                    >
                      {stat.label}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Stack>
          </Grid>
          <Grid item xs={12} md={6}>
            <Box sx={{ position: 'relative', minHeight: { xs: 300, md: 380 } }}>
              <Box
                sx={{
                  position: 'absolute',
                  inset: { xs: 18, md: 28 },
                  borderRadius: 5,
                  backgroundImage: `linear-gradient(160deg, ${alpha('#0f172a', 0.25)}, ${alpha('#020617', 0.65)}), url(${imageHero})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  filter: 'saturate(1.15)',
                  boxShadow: `0 42px 90px ${alpha(theme.palette.primary.main, 0.38)}`,
                  transform: 'rotate(-3deg)',
                }}
              />
              <Box
                sx={{
                  position: 'absolute',
                  inset: { xs: 34, md: 48 },
                  borderRadius: 5,
                  border: `1px solid ${alpha(theme.palette.common.white, theme.palette.mode === 'light' ? 0.6 : 0.28)}`,
                  opacity: 0.35,
                }}
              />
              <Paper
                sx={{
                  position: 'absolute',
                  bottom: { xs: 18, md: 32 },
                  right: { xs: 18, md: 36 },
                  px: { xs: 2.6, md: 3 },
                  py: { xs: 2.2, md: 2.6 },
                  borderRadius: 3,
                  background: alpha(theme.palette.background.paper, theme.palette.mode === 'light' ? 0.92 : 0.32),
                  backdropFilter: 'blur(18px)',
                  border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.16 : 0.4)}`,
                  boxShadow: `0 25px 60px ${alpha(theme.palette.primary.main, 0.25)}`,
                  maxWidth: 280,
                }}
              >
                <Stack spacing={1.4}>
                  <Typography variant='subtitle2' fontWeight={700}>
                    Live feed preview
                  </Typography>
                  <Typography variant='caption' color='text.secondary'>
                    The next refresh stitches new tourism, mobility, and jobs data into the map layers.
                  </Typography>
                  <Stack spacing={0.8}>
                    {modules.slice(0, 3).map((module) => (
                      <Chip
                        key={module.title}
                        icon={module.icon}
                        label={module.title}
                        size='small'
                        sx={{
                          fontWeight: 600,
                          borderRadius: 20,
                          bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.14 : 0.28),
                          color: theme.palette.mode === 'light' ? theme.palette.primary.dark : theme.palette.primary.contrastText,
                        }}
                      />
                    ))}
                  </Stack>
                  <Typography variant='caption' color='text.secondary'>
                    Sync cadence: 08:00 & 20:00 GMT
                  </Typography>
                </Stack>
              </Paper>
            </Box>
          </Grid>
        </Grid>
      </Box>

      <Stack spacing={{ xs: 3, md: 4.5 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={{ xs: 1.5, md: 2.5 }} alignItems={{ md: 'center' }}>
          <Box>
            <Typography variant='h4' fontWeight={800}>
              Choose a surface to dive deeper
            </Typography>
            <Typography variant='body2' color='text.secondary' sx={{ mt: 0.6, maxWidth: 520 }}>
              Each module is tuned for briefing workflows - jump in and the dataset is already filtered, styled, and
              ready for storytelling.
            </Typography>
          </Box>
        </Stack>
        <Grid container spacing={2.4}>
          {modules.map((module, index) => (
            <Grid item xs={12} sm={6} md={4} key={module.title}>
              <motion.div whileHover={{ y: -6 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}>
                <Paper
                  component={RouterLink}
                  to={module.to}
                  sx={{
                    p: { xs: 3, md: 3.5 },
                    height: '100%',
                    display: 'grid',
                    gap: 2.2,
                    textDecoration: 'none',
                    borderRadius: 4,
                    background: alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.08 : 0.18),
                    border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.18 : 0.35)}`,
                    transition: 'border-color .3s ease, box-shadow .3s ease',
                    boxShadow: `0 22px 45px ${alpha(theme.palette.primary.main, 0.18)}`,
                    '&:hover': {
                      borderColor: alpha(theme.palette.secondary.main, 0.55),
                      boxShadow: `0 40px 70px ${alpha(theme.palette.secondary.main, 0.28)}`,
                    },
                  }}
                >
                  <Stack direction='row' alignItems='center' spacing={1.5}>
                    <Chip
                      label={`0${index + 1}`}
                      size='small'
                      sx={{
                        borderRadius: 999,
                        fontWeight: 700,
                        backgroundColor: alpha(theme.palette.secondary.main, theme.palette.mode === 'light' ? 0.16 : 0.32),
                        color: theme.palette.mode === 'light' ? theme.palette.secondary.dark : theme.palette.secondary.light,
                      }}
                    />
                    <Typography variant='overline' sx={{ letterSpacing: 1.2, color: 'text.secondary' }}>
                      {module.to.replace('/', '') || 'home'}
                    </Typography>
                  </Stack>
                  <Stack spacing={1.2}>
                    <Typography variant='h6' fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {module.icon}
                      {module.title}
                    </Typography>
                    <Typography variant='body2' color='text.secondary'>
                      {module.description}
                    </Typography>
                  </Stack>
                  <Button
                    component='span'
                    size='small'
                    endIcon={<ArrowForwardIcon fontSize='small' />}
                    sx={{ justifySelf: 'flex-start', textTransform: 'none', fontWeight: 600, pointerEvents: 'none' }}
                  >
                    Launch module
                  </Button>
                </Paper>
              </motion.div>
            </Grid>
          ))}
        </Grid>
      </Stack>

      <Paper
        sx={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: { xs: 4, md: 5 },
          px: { xs: 3.2, md: 4.5 },
          py: { xs: 4, md: 5 },
          background: theme.palette.mode === 'light'
            ? alpha(theme.palette.secondary.main, 0.14)
            : alpha(theme.palette.secondary.main, 0.28),
          border: `1px solid ${alpha(theme.palette.secondary.main, theme.palette.mode === 'light' ? 0.18 : 0.35)}`,
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(circle at 12% 18%, ${alpha('#ffffff', 0.45)} 0%, transparent 46%)`,
            pointerEvents: 'none',
          },
        }}
      >
        <Stack spacing={{ xs: 3, md: 4 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2.5} justifyContent='space-between'>
            <Typography variant='h5' fontWeight={800} sx={{ maxWidth: 460 }}>
              Built for rapid briefings, stakeholder walk-throughs, and live command sessions.
            </Typography>
            <Typography variant='body2' color='text.secondary' sx={{ maxWidth: 420 }}>
              Send the link, open on widescreen, or keep it in your pocket - London Nexus orchestrates the format so you
              can focus on the narrative.
            </Typography>
          </Stack>
          <Grid container spacing={{ xs: 2.5, md: 3.5 }}>
            {takeaways.map((item, index) => (
              <Grid item xs={12} md={4} key={item.title}>
                <Stack spacing={1.6}>
                  <Chip
                    label={`Capability ${index + 1}`}
                    size='small'
                    sx={{
                      width: 'fit-content',
                      borderRadius: 999,
                      fontWeight: 600,
                      backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === 'light' ? 0.9 : 0.35),
                    }}
                  />
                  <Typography variant='subtitle1' fontWeight={700}>
                    {item.title}
                  </Typography>
                  <Typography variant='body2' color='text.secondary'>
                    {item.description}
                  </Typography>
                </Stack>
              </Grid>
            ))}
          </Grid>
        </Stack>
      </Paper>

      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: { xs: 4, md: 6 },
          p: { xs: 4, md: 5.2 },
          backgroundImage: `linear-gradient(125deg, ${alpha('#020817', 0.7)}, rgba(2,8,23,0.92)), url(${imageNight})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          color: '#f8fafc',
          display: 'grid',
          gap: { xs: 2.8, md: 3.6 },
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            background: `linear-gradient(160deg, ${alpha('#020817', 0.6)} 0%, transparent 45%)`,
          },
        }}
      >
        <Stack spacing={1.5} sx={{ position: 'relative', zIndex: 1 }}>
          <Typography variant='h4' fontWeight={800}>
            Showcase-ready in every environment.
          </Typography>
          <Typography variant='body1' sx={{ maxWidth: 520, color: alpha('#e2e8f0', 0.85) }}>
            Switch modes, upload assets, and personalise avatars without breaking stride. London Nexus is tuned for
            dazzling demos and heads-down research alike.
          </Typography>
        </Stack>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          sx={{ position: 'relative', zIndex: 1 }}
        >
          <Button component={RouterLink} to='/signup' variant='contained' sx={{ minWidth: 190, borderRadius: 999 }}>
            Create an account
          </Button>
          <Button
            component={RouterLink}
            to='/uploads'
            variant='outlined'
            color='inherit'
            sx={{ borderRadius: 999, borderColor: alpha('#f8fafc', 0.6) }}
          >
            Explore uploads
          </Button>
          <Button
            component={RouterLink}
            to='/admin'
            color='inherit'
            sx={{ borderRadius: 999, textTransform: 'none', opacity: 0.85 }}
          >
            Peek at admin console
          </Button>
        </Stack>
      </Box>
    </Stack>
  )
}
function Tourism({ user, progress, loading: progressLoading, onRefresh }) {
  const [items, setItems] = React.useState([])
  const [searchLoading, setSearchLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [preview, setPreview] = React.useState(null)
  const defaults = React.useRef({ q: 'restaurants', type: 'all', near: 'London' })
  const [visitPlace, setVisitPlace] = React.useState('')
  const [visitNotes, setVisitNotes] = React.useState('')
  const [photoSlots, setPhotoSlots] = React.useState([null, null])
  const [visitError, setVisitError] = React.useState('')
  const [visitSuccess, setVisitSuccess] = React.useState('')
  const [isSubmittingVisit, setIsSubmittingVisit] = React.useState(false)
  const [recommendations, setRecommendations] = React.useState([])
  const [recommendationsProfile, setRecommendationsProfile] = React.useState(null)
  const [recommendationsLoading, setRecommendationsLoading] = React.useState(false)
  const [recommendationsError, setRecommendationsError] = React.useState('')
  const visitFormRef = React.useRef(null)
  const isAuthenticated = Boolean(user?.id)

  const tourSummary = React.useMemo(() => summarizeTourProgress(progress), [progress])
  const { visits, approvedVisits, pendingVisits, rejectedVisits, totalPoints } = tourSummary
  const lifetimeVisits = visits.length

  const { currentRank, nextRank, nextRankProgress, pointsToNextRank } = React.useMemo(
    () => deriveRankState(totalPoints),
    [totalPoints],
  )

  const level = React.useMemo(() => Math.max(1, Math.floor(totalPoints / 360) + 1), [totalPoints])
  const RankIcon = currentRank.icon || UNRANKED_RANK.icon
  const rankAccent = currentRank.accent || UNRANKED_RANK.accent

  const loadRecommendations = React.useCallback(async () => {
    if (!isAuthenticated) {
      setRecommendations([])
      setRecommendationsProfile(null)
      setRecommendationsError('')
      return
    }
    setRecommendationsLoading(true)
    setRecommendationsError('')
    try {
      const data = await authFetchJSON('/api/tourism/recommendations')
      setRecommendations(Array.isArray(data?.recommendations) ? data.recommendations : [])
      setRecommendationsProfile(data?.profile || null)
    } catch (err) {
      setRecommendations([])
      setRecommendationsProfile(null)
      setRecommendationsError(err.message || 'Unable to load personalised picks right now.')
    } finally {
      setRecommendationsLoading(false)
    }
  }, [isAuthenticated])

  React.useEffect(() => {
    if (isAuthenticated) {
      loadRecommendations()
    }
  }, [isAuthenticated, loadRecommendations, lifetimeVisits])

  const toPreviewDataUrl = React.useCallback(
    (file) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(new Error('Could not read file'))
        reader.readAsDataURL(file)
      }),
    [],
  )

  const handlePhotoSelect = React.useCallback(
    (index) => async (event) => {
      const file = event.target.files && event.target.files[0]
      if (!file) return
      if (file.size > 8 * 1024 * 1024) {
        setVisitError('Please choose images smaller than 8 MB.')
        event.target.value = ''
        return
      }
      try {
        const dataUrl = await toPreviewDataUrl(file)
        setPhotoSlots((prev) => {
          const clone = [...prev]
          clone[index] = { name: file.name, dataUrl, file }
          return clone
        })
        setVisitError('')
        setVisitSuccess('')
      } catch (err) {
        setVisitError(err.message || 'Unable to load image preview.')
      } finally {
        event.target.value = ''
      }
    },
    [toPreviewDataUrl],
  )

  const handleClearPhoto = React.useCallback((index) => {
    setPhotoSlots((prev) => {
      const clone = [...prev]
      clone[index] = null
      return clone
    })
    setVisitSuccess('')
  }, [])

  const handlePrefillVisit = React.useCallback(
    (title) => {
      setVisitPlace(title || '')
      setVisitError('')
      setVisitSuccess('')
      if (visitFormRef.current) {
        visitFormRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    },
    [],
  )

  const handleSubmitVisit = React.useCallback(
    async (event) => {
      event.preventDefault()
      if (!isAuthenticated) {
        setVisitError('Log in or sign up to submit visits and earn ranks.')
        return
      }
      const trimmedPlace = visitPlace.trim()
      if (!trimmedPlace) {
        setVisitError('Add the London location you explored.')
        return
      }
      const preparedSlots = photoSlots.filter((slot) => {
        if (!slot || typeof slot !== 'object') return false
        const value = slot.file
        if (!value) return false
        if (typeof File !== 'undefined' && value instanceof File) return true
        if (typeof Blob !== 'undefined' && value instanceof Blob) return true
        return typeof value === 'object' && typeof value.size === 'number'
      })
      if (preparedSlots.length < 2) {
        setVisitError('Upload both photos to verify your visit.')
        return
      }
      setVisitError('')
      setVisitSuccess('')
      setIsSubmittingVisit(true)
      try {
        const form = new FormData()
        form.append('place', trimmedPlace)
        if (visitNotes.trim()) form.append('notes', visitNotes.trim())
        preparedSlots.forEach((slot, index) => {
          const file = slot.file
          const fileName = (file && file.name) || `visit-photo-${index + 1}.jpg`
          form.append(index === 0 ? 'photo1' : index === 1 ? 'photo2' : 'photos', file, fileName)
        })
        photoSlots.forEach((slot) => {
          if (slot?.dataUrl && typeof slot.dataUrl === 'string' && slot.dataUrl.startsWith('data:')) {
            form.append('photo_data_urls', slot.dataUrl)
          }
        })
        await authFetchJSON('/api/tourism/visits', { method: 'POST', body: form })
        setVisitPlace('')
        setVisitNotes('')
        setPhotoSlots([null, null])
        setVisitSuccess('Visit submitted for review! Points unlock once an admin approves it.')
        await Promise.resolve(onRefresh?.())
        await loadRecommendations()
      } catch (err) {
        setVisitError(err.message || 'Unable to log your visit right now.')
      } finally {
        setIsSubmittingVisit(false)
      }
    },
    [isAuthenticated, visitPlace, visitNotes, photoSlots, onRefresh, loadRecommendations],
  )

  const insights = React.useMemo(
    () => [
      {
        label: 'Hospitality venues tracked',
        value: '9.4k',
        helper: 'Sourced from OpenStreetMap, Nominatim, and OpenTripMap feeds.',
        icon: <StorefrontIcon fontSize='small' />,
      },
      {
        label: 'Adaptive radius',
        value: 'Up to 4 km',
        helper: 'Each search re-centres around the chosen borough or keyword.',
        icon: <ExploreIcon fontSize='small' />,
        tone: 'secondary',
      },
      {
        label: 'Refresh cadence',
        value: 'Every 12 hours',
        helper: 'Background tasks sync datasets twice a day for freshness.',
        icon: <UpdateIcon fontSize='small' />,
        tone: 'warning',
      },
    ],
    [],
  )

  const runSearch = React.useCallback(async ({ q, type, near }) => {
    setSearchLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      params.set('type', type || 'all')
      if (near) params.set('near', near)
      const data = await fetchJSON(`/api/tourism/search?${params.toString()}`)
      const mapped = (data?.items || []).map((item) => {
        const meta = buildTourismMeta(item.tags)
        return {
          id: item.id || item.name,
          title: item.name || item.title,
          subtitle: item.address || meta.join(' | ') || 'Address not provided',
          link: item.link || item.url,
          lat: item.lat,
          lon: item.lon,
          meta,
          source: formatSource(item.source),
        }
      })
      setItems(mapped)
    } catch (err) {
      setError(formatError(err))
      setItems([])
    } finally {
      setSearchLoading(false)
    }
  }, [])

  React.useEffect(() => {
    runSearch(defaults.current)
  }, [runSearch])

  return (
    <Page
      badge='City experience'
      title='Tourism intelligence'
      description="Blend OSM, Nominatim, and optional OpenTripMap data to surface London's hospitality hotspots in real-time."
    >
      <Grid container spacing={2.4}>
        {insights.map((insight) => (
          <Grid item xs={12} md={4} key={insight.label}>
            <InsightCard {...insight} />
          </Grid>
        ))}
        <Grid item xs={12} md={6}>
          <Paper
            sx={{
              position: 'relative',
              overflow: 'hidden',
              p: { xs: 3.2, md: 3.8 },
              borderRadius: 4,
              height: '100%',
              display: 'grid',
              gap: 1.8,
              background: (theme) =>
                `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.3)}, ${alpha('#0b1220', 0.9)})`,
              color: '#f8fafc',
              border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.45)}`,
              boxShadow: (theme) => `0 34px 68px ${alpha(theme.palette.primary.main, 0.32)}`,
              '&::before': {
                content: '""',
                position: 'absolute',
                inset: '-35% 50% auto -20%',
                background: 'radial-gradient(circle, rgba(255,255,255,0.42), transparent 65%)',
                opacity: 0.5,
              },
            }}
          >
            <Typography variant='subtitle2' sx={{ letterSpacing: 0.4, color: 'rgba(226,232,240,0.75)' }}>
              Suggested curation
            </Typography>
            <Typography variant='h5' fontWeight={700}>
              Design-forward evenings in Shoreditch
            </Typography>
            <Typography variant='body2' sx={{ color: 'rgba(226,232,240,0.85)' }}>
              Activate a ready-made query combining galleries, late-night dining, and boutique hotels along the Tech City corridor.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.2} alignItems={{ xs: 'stretch', sm: 'center' }}>
              <Button
                variant='contained'
                color='secondary'
                onClick={() => runSearch({ q: 'gallery', type: 'all', near: 'Shoreditch' })}
                sx={{ textTransform: 'none', borderRadius: 999 }}
              >
                Load art crawl
              </Button>
              <Button
                variant='outlined'
                color='inherit'
                onClick={() => setPreview(null)}
                sx={{ textTransform: 'none', borderRadius: 999, borderColor: 'rgba(248,250,252,0.6)' }}
              >
                Clear preview
              </Button>
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      <Grid container spacing={2.4} sx={{ mt: 0.5 }}>
        <Grid item xs={12} md={5}>
          <Paper
            sx={{
              position: 'relative',
              overflow: 'hidden',
              p: { xs: 3, md: 3.4 },
              borderRadius: 4,
              display: 'grid',
              gap: 1.8,
              border: (theme) =>
                `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.22 : 0.38)}`,
              background: (theme) =>
                theme.palette.mode === 'light'
                  ? `linear-gradient(150deg, ${alpha(theme.palette.primary.light, 0.28)}, rgba(248,250,252,0.92))`
                  : `linear-gradient(150deg, ${alpha('#0f172a', 0.86)}, rgba(15,23,42,0.8))`,
              boxShadow: (theme) => `0 34px 62px ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.22 : 0.36)}`,
              '&::before': {
                content: '""',
                position: 'absolute',
                inset: '-32% 44% auto -18%',
                background: 'radial-gradient(circle, rgba(255,255,255,0.38), transparent 68%)',
                opacity: 0.6,
              },
            }}
          >
            {progressLoading && (
              <LinearProgress
                variant='indeterminate'
                sx={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  borderRadius: 0,
                  opacity: 0.55,
                }}
              />
            )}
            <Stack spacing={1.4} sx={{ position: 'relative', zIndex: 1 }}>
              <Avatar
                variant='rounded'
                sx={{
                  width: 56,
                  height: 56,
                  borderRadius: 18,
                  backgroundColor: (theme) => alpha(rankAccent, theme.palette.mode === 'light' ? 0.25 : 0.4),
                  color: (theme) => (theme.palette.mode === 'light' ? theme.palette.common.black : theme.palette.common.white),
                  border: (theme) => `1px solid ${alpha(rankAccent, theme.palette.mode === 'light' ? 0.4 : 0.65)}`,
                }}
              >
                <RankIcon fontSize='medium' />
              </Avatar>
              <Typography variant='overline' sx={{ letterSpacing: 0.6, opacity: 0.8 }}>
                Progress tracker
              </Typography>
              <Stack spacing={0.8}>
                <Stack direction='row' spacing={1} alignItems='center'>
                  <Typography variant='h4' fontWeight={800}>
                    {totalPoints} pts
                  </Typography>
                  <Chip
                    icon={<RankIcon fontSize='small' />}
                    label={currentRank.title}
                    variant='outlined'
                    sx={{
                      fontWeight: 700,
                      borderRadius: 999,
                      backgroundColor: (theme) => alpha(rankAccent, theme.palette.mode === 'light' ? 0.22 : 0.35),
                      borderColor: (theme) => alpha(rankAccent, theme.palette.mode === 'light' ? 0.42 : 0.6),
                      color: (theme) => (theme.palette.mode === 'light' ? theme.palette.common.black : theme.palette.common.white),
                    }}
                  />
                </Stack>
                <Typography variant='body2' color='text.secondary'>
                  Level {level} explorer {nextRank ? `- ${pointsToNextRank} pts to ${nextRank.title}` : '- top rank unlocked'}
                </Typography>
              </Stack>
              <Box>
                <LinearProgress
                  variant='determinate'
                  value={nextRankProgress}
                  sx={{
                    height: 10,
                    borderRadius: 999,
                    backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.12),
                    '& .MuiLinearProgress-bar': {
                      borderRadius: 999,
                    },
                  }}
                />
                <Typography variant='caption' color='text.secondary' sx={{ display: 'block', mt: 0.8 }}>
                  {nextRank ? `${nextRankProgress}% towards ${nextRank.title}` : 'You have reached the pinnacle rank'}
                </Typography>
              </Box>
              <Stack direction='row' spacing={1} flexWrap='wrap' useFlexGap>
                <Chip
                  icon={<CheckCircleIcon fontSize='small' />}
                  label={`${approvedVisits.length} approved`}
                  color='success'
                  variant='outlined'
                  sx={{ borderRadius: 999 }}
                />
                <Chip
                  icon={<ScheduleIcon fontSize='small' />}
                  label={`${pendingVisits.length} pending`}
                  color='warning'
                  variant='outlined'
                  sx={{ borderRadius: 999 }}
                />
                <Chip
                  icon={<CloudUploadIcon fontSize='small' />}
                  label={`${lifetimeVisits} submissions`}
                  variant='outlined'
                  sx={{ borderRadius: 999 }}
                />
                {rejectedVisits.length > 0 && (
                  <Chip
                    label={`${rejectedVisits.length} rejected`}
                    color='error'
                    variant='outlined'
                    sx={{ borderRadius: 999 }}
                  />
                )}
              </Stack>
              <Typography variant='caption' color='text.secondary'>
                Keep checking back after an admin review—each approval pushes you up the tourist rankings.
              </Typography>
            </Stack>
          </Paper>
        </Grid>
        <Grid item xs={12} md={7}>
          <Paper
            component='form'
            ref={visitFormRef}
            onSubmit={handleSubmitVisit}
            sx={{
              position: 'relative',
              overflow: 'hidden',
              p: { xs: 3.2, md: 3.4 },
              borderRadius: 4,
              display: 'grid',
              gap: 1.6,
              border: (theme) =>
                `1px solid ${alpha(theme.palette.secondary.main, theme.palette.mode === 'light' ? 0.18 : 0.32)}`,
              background: (theme) =>
                theme.palette.mode === 'light'
                  ? `linear-gradient(145deg, ${alpha(theme.palette.secondary.light, 0.18)}, #ffffff)`
                  : `linear-gradient(145deg, ${alpha('#101827', 0.82)}, rgba(15,23,42,0.84))`,
              boxShadow: (theme) => `0 32px 62px ${alpha(theme.palette.secondary.main, theme.palette.mode === 'light' ? 0.2 : 0.34)}`,
            }}
          >
            <Stack spacing={1.2}>
              <Typography variant='overline' sx={{ letterSpacing: 0.6, opacity: 0.8 }}>
                Submit proof
              </Typography>
              <Typography variant='h6' fontWeight={700}>
                Log a London experience
              </Typography>
              <Typography variant='body2' color='text.secondary'>
                Upload two photos from your outing. Once an admin approves the evidence you will earn fresh points.
              </Typography>
              {!isAuthenticated && (
                <Alert severity='info' sx={{ borderRadius: 3 }}>
                  Sign in to upload photos and climb the explorer ranks.
                </Alert>
              )}
            </Stack>
            <TextField
              label='Where did you go?'
              value={visitPlace}
              onChange={(event) => {
                setVisitPlace(event.target.value)
                setVisitSuccess('')
              }}
              placeholder='e.g. Sky Garden, Borough Market, Tate Modern'
              required
              disabled={!isAuthenticated || isSubmittingVisit}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 3,
                },
              }}
            />
            <TextField
              label='What stood out?'
              value={visitNotes}
              onChange={(event) => {
                setVisitNotes(event.target.value)
                setVisitSuccess('')
              }}
              multiline
              minRows={3}
              placeholder='Share a highlight, hidden gem, or travel tip for fellow explorers (optional)'
              disabled={!isAuthenticated || isSubmittingVisit}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 3,
                },
              }}
            />
            <Stack spacing={1.2}>
              <Typography variant='subtitle2' sx={{ fontWeight: 600 }}>
                Proof of presence
              </Typography>
              <Typography variant='caption' color='text.secondary'>
                Provide two different photos—think street view, interior shot, or the best dish you tried.
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.4} alignItems={{ xs: 'stretch', sm: 'flex-start' }}>
                {[0, 1].map((slot) => (
                  <Box
                    key={`photo-slot-${slot}`}
                    sx={{
                      flex: 1,
                      display: 'grid',
                      gap: 0.8,
                    }}
                  >
                    <Button
                      variant={photoSlots[slot] ? 'contained' : 'outlined'}
                      color={photoSlots[slot] ? 'secondary' : 'inherit'}
                      component='label'
                      startIcon={photoSlots[slot] ? <CheckCircleIcon fontSize='small' /> : <CloudUploadIcon fontSize='small' />}
                      disabled={!isAuthenticated || isSubmittingVisit}
                      sx={{ textTransform: 'none', borderRadius: 999, justifyContent: 'flex-start' }}
                    >
                      {photoSlots[slot] ? 'Replace photo' : `Upload photo ${slot + 1}`}
                      <input
                        hidden
                        type='file'
                        accept='image/*'
                        onChange={handlePhotoSelect(slot)}
                        disabled={!isAuthenticated || isSubmittingVisit}
                      />
                    </Button>
                    {photoSlots[slot] ? (
                      <Stack spacing={0.6}>
                        <Box
                          component='img'
                          src={photoSlots[slot].dataUrl}
                          alt={`Proof ${slot + 1} for ${visitPlace || 'London visit'}`}
                          loading='lazy'
                          sx={{
                            width: '100%',
                            maxWidth: 220,
                            height: 120,
                            objectFit: 'cover',
                            borderRadius: 2.2,
                            border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.28)}`,
                          }}
                        />
                        <Typography variant='caption' color='text.secondary'>
                          {photoSlots[slot].name}
                        </Typography>
                        <Button
                          size='small'
                          color='inherit'
                          onClick={() => handleClearPhoto(slot)}
                          disabled={isSubmittingVisit}
                          sx={{ textTransform: 'none', alignSelf: 'flex-start' }}
                        >
                          Remove photo
                        </Button>
                      </Stack>
                    ) : (
                      <Typography variant='caption' color='text.secondary'>
                        JPG or PNG, max 4&nbsp;MB.
                      </Typography>
                    )}
                  </Box>
                ))}
              </Stack>
            </Stack>
            {visitSuccess && (
              <Alert severity='success' sx={{ borderRadius: 3 }}>
                {visitSuccess}
              </Alert>
            )}
            {visitError && <Alert severity='error'>{visitError}</Alert>}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }}>
              <Button
                type='submit'
                variant='contained'
                disabled={!isAuthenticated || isSubmittingVisit}
                startIcon={isSubmittingVisit ? <CircularProgress size={16} /> : <CloudUploadIcon fontSize='small' />}
                sx={{ textTransform: 'none', borderRadius: 999 }}
              >
                Submit for approval
              </Button>
              <Button
                type='button'
                variant='text'
                onClick={() => {
                  setVisitPlace('')
                  setVisitNotes('')
                  setPhotoSlots([null, null])
                  setVisitError('')
                  setVisitSuccess('')
                }}
                disabled={isSubmittingVisit}
                sx={{ textTransform: 'none', borderRadius: 999 }}
              >
                Reset form
              </Button>
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      {isAuthenticated && (
        <Paper
          sx={{
            mt: 3,
            p: { xs: 3, md: 3.4 },
            borderRadius: 4,
            display: 'grid',
            gap: 1.6,
            border: (theme) => `1px solid ${alpha(theme.palette.secondary.main, theme.palette.mode === 'light' ? 0.18 : 0.32)}`,
            background: (theme) =>
              theme.palette.mode === 'light'
                ? `linear-gradient(148deg, ${alpha(theme.palette.secondary.light, 0.22)}, rgba(248,250,252,0.95))`
                : `linear-gradient(148deg, ${alpha('#0f172a', 0.82)}, rgba(11,18,32,0.88))`,
            boxShadow: (theme) => `0 32px 60px ${alpha(theme.palette.secondary.main, theme.palette.mode === 'light' ? 0.22 : 0.35)}`,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {recommendationsLoading && (
            <LinearProgress
              variant='indeterminate'
              sx={{ position: 'absolute', top: 0, left: 0, right: 0, borderRadius: 0, opacity: 0.55 }}
            />
          )}
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.2} alignItems={{ xs: 'flex-start', md: 'center' }}>
            <Box>
              <Typography variant='h6' fontWeight={700}>
                {recommendationsProfile?.title || 'Personalised picks'}
              </Typography>
              <Typography variant='body2' color='text.secondary' sx={{ mt: 0.5 }}>
                {recommendationsProfile?.summary ||
                  'Unlock tailored experiences by exploring the city—your profile adapts with every approved visit.'}
              </Typography>
            </Box>
            <Box sx={{ flex: 1 }} />
            <Button
              variant='outlined'
              onClick={() => loadRecommendations()}
              disabled={recommendationsLoading}
              sx={{ textTransform: 'none', borderRadius: 999 }}
            >
              Refresh picks
            </Button>
          </Stack>
          {recommendationsError && <Alert severity='error'>{recommendationsError}</Alert>}
          {!recommendationsError && recommendationsProfile?.preferredTags && recommendationsProfile.preferredTags.length > 0 && (
            <Stack direction='row' spacing={1} flexWrap='wrap' useFlexGap>
              {recommendationsProfile.preferredTags.map((tag) => (
                <Chip key={tag} label={`Focus: ${tag}`} size='small' variant='outlined' sx={{ borderRadius: 999 }} />
              ))}
            </Stack>
          )}
          <Stack spacing={1.4}>
            {recommendations.length === 0 && !recommendationsLoading ? (
              <Typography variant='body2' color='text.secondary'>
                Visit a few locations and submit photo proof to unlock tailored recommendations.
              </Typography>
            ) : (
              recommendations.map((rec) => (
                <Paper
                  key={rec.id}
                  variant='outlined'
                  sx={{
                    p: { xs: 2.2, md: 2.4 },
                    borderRadius: 3,
                    display: 'grid',
                    gap: 0.8,
                    border: (theme) => `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.18 : 0.32)}`,
                    backgroundColor: (theme) =>
                      alpha(theme.palette.background.paper, theme.palette.mode === 'light' ? 0.9 : 0.15),
                  }}
                >
                  <Stack direction='row' spacing={1} alignItems='center'>
                    <Chip label={`Rank ${rec.rank}`} size='small' color='primary' sx={{ borderRadius: 999 }} />
                    <Typography variant='subtitle1' fontWeight={700}>
                      {rec.name}
                    </Typography>
                    <Box sx={{ flex: 1 }} />
                    {rec.area && (
                      <Chip label={rec.area} size='small' variant='outlined' sx={{ borderRadius: 999 }} />
                    )}
                  </Stack>
                  <Typography variant='body2' color='text.secondary'>
                    {rec.description}
                  </Typography>
                  <Typography variant='caption' color='text.secondary'>
                    {rec.explanation}
                  </Typography>
                  <Stack direction='row' spacing={1}>
                    {rec.tags &&
                      rec.tags.map((tag) => (
                        <Chip key={`${rec.id}-${tag}`} label={tag} size='small' variant='outlined' sx={{ borderRadius: 999 }} />
                      ))}
                  </Stack>
                  <Stack direction='row' spacing={1}>
                    {rec.link && (
                      <Button
                        size='small'
                        variant='contained'
                        href={rec.link}
                        target='_blank'
                        rel='noreferrer'
                        sx={{ textTransform: 'none', borderRadius: 999 }}
                      >
                        View details
                      </Button>
                    )}
                    <Button
                      size='small'
                      variant='text'
                      onClick={() => handlePrefillVisit(rec.name)}
                      sx={{ textTransform: 'none', borderRadius: 999 }}
                    >
                      Log this visit
                    </Button>
                  </Stack>
                </Paper>
              ))
            )}
          </Stack>
        </Paper>
      )}

      <SearchBar
        heading='Discover experiences'
        description='Tune the hospitality dataset by keyword, venue type, and borough emphasis.'
        placeholder="Try 'rooftop bar', 'design hotel', 'museum'"
        withType
        typeOptions={[
          { label: 'All experiences', value: 'all' },
          { label: 'Restaurants & dining', value: 'restaurant' },
          { label: 'Hotels & stays', value: 'hotel' },
          { label: 'Landmarks & culture', value: 'attraction' },
        ]}
        withLocation
        defaultQuery={defaults.current.q}
        defaultType={defaults.current.type}
        defaultLocation={defaults.current.near}
        actionLabel='Search venues'
        loading={searchLoading}
        onSubmit={runSearch}
      />
      {error && <Alert severity='error'>{error}</Alert>}
      {!searchLoading && items.length === 0 && !error && (
        <EmptyState
          title='No venues matched that search'
          description='Search for hospitality themes (e.g., vegan brunch, design hotel, gallery) or adjust the radius.'
        />
      )}
      <ResultsGrid
        loading={searchLoading}
        items={items}
        renderItem={(item) => (
          <Grid item xs={12} md={6} lg={4} key={item.id}>
            <ResultCard
              {...item}
              primaryAction={
                <Button size='small' onClick={() => setPreview(item)} sx={{ textTransform: 'none', borderRadius: 999 }}>
                  Quick preview
                </Button>
              }
              secondaryAction={
                <Button
                  size='small'
                  variant='outlined'
                  onClick={() => handlePrefillVisit(item.title)}
                  sx={{ textTransform: 'none', borderRadius: 999 }}
                >
                  Log visit
                </Button>
              }
            />
          </Grid>
        )}
      />
      <Paper
        sx={{
          mt: 4,
          p: { xs: 3.2, md: 3.6 },
          borderRadius: 4,
          display: 'grid',
          gap: 1.8,
          border: (theme) =>
            `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.16 : 0.34)}`,
          background: (theme) =>
            theme.palette.mode === 'light'
              ? `linear-gradient(150deg, ${alpha(theme.palette.primary.light, 0.18)}, rgba(248,250,252,0.94))`
              : `linear-gradient(150deg, ${alpha('#0b1220', 0.86)}, rgba(11,18,32,0.84))`,
          boxShadow: (theme) => `0 34px 60px ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.18 : 0.32)}`,
        }}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.2} alignItems={{ xs: 'flex-start', md: 'center' }}>
          <Typography variant='h6' fontWeight={700}>
            Journey log
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Chip label={`${lifetimeVisits} total submissions`} variant='outlined' sx={{ borderRadius: 999 }} />
        </Stack>
        <Typography variant='body2' color='text.secondary'>
          Track every submission and its moderation outcome. Your points tally grows each time an admin marks a visit as
          approved.
        </Typography>
        {visits.length === 0 ? (
          <EmptyState
            title='No memories logged yet'
            description='Start your journey by logging a visit and sharing two photos to unlock your first rank upgrade.'
          />
        ) : (
          <Stack spacing={1.6}>
            {visits.map((visit) => {
              const statusLabel =
                visit.status === 'approved'
                  ? 'Approved'
                  : visit.status === 'rejected'
                  ? 'Rejected'
                  : 'Pending approval'
              const statusColor = visit.status === 'approved' ? 'success' : visit.status === 'rejected' ? 'error' : 'warning'
              const awardedPoints =
                typeof visit.points === 'number' ? visit.points : visit.status === 'approved' ? TOUR_POINTS_PER_APPROVAL : 0
              return (
                <Box
                  key={visit.id}
                  sx={{
                    p: { xs: 2.4, md: 2.6 },
                    borderRadius: 3,
                    backgroundColor: (theme) =>
                      alpha(theme.palette.background.paper, theme.palette.mode === 'light' ? 0.75 : 0.25),
                    border: (theme) => `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.12 : 0.28)}`,
                    display: 'grid',
                    gap: 1.1,
                  }}
                >
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'flex-start', sm: 'center' }}>
                    <Typography variant='subtitle1' fontWeight={600}>
                      {visit.place}
                    </Typography>
                    <Box sx={{ flex: 1 }} />
                    <Stack direction='row' spacing={1}>
                      <Chip size='small' label={statusLabel} color={statusColor} variant='outlined' sx={{ borderRadius: 999 }} />
                      {awardedPoints > 0 && (
                        <Chip size='small' label={`+${awardedPoints} pts`} color='success' sx={{ borderRadius: 999 }} />
                      )}
                    </Stack>
                  </Stack>
                  <Typography variant='caption' color='text.secondary'>
                    Submitted {formatDate(visit.submittedAt)}
                    {visit.status === 'approved' && visit.approvedAt ? ` • Approved ${formatDate(visit.approvedAt)}` : ''}
                    {visit.status === 'rejected' && visit.reviewedAt ? ` • Reviewed ${formatDate(visit.reviewedAt)}` : ''}
                  </Typography>
                  {visit.notes && (
                    <Typography variant='body2' color='text.secondary'>
                      "{visit.notes}"
                    </Typography>
                  )}
                  {Array.isArray(visit.photos) && visit.photos.length > 0 && (
                    <Stack direction='row' spacing={1.2} flexWrap='wrap' useFlexGap>
                      {visit.photos.map((photo, photoIndex) => (
                        <Box
                          component='img'
                          key={`${visit.id}-photo-${photoIndex}`}
                          src={photo}
                          alt={`Visit proof ${photoIndex + 1} for ${visit.place}`}
                          loading='lazy'
                          sx={{
                            width: 120,
                            height: 86,
                            objectFit: 'cover',
                            borderRadius: 1.8,
                            border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.24)}`,
                          }}
                        />
                      ))}
                    </Stack>
                  )}
                </Box>
              )
            })}
          </Stack>
        )}
      </Paper>
      <Dialog open={Boolean(preview)} onClose={() => setPreview(null)} maxWidth='sm' fullWidth>
        <DialogTitle>{preview?.title}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5}>
            <Typography color='text.secondary'>{preview?.subtitle}</Typography>
            {preview?.meta && preview.meta.length > 0 && (
              <Stack direction='row' spacing={1} flexWrap='wrap'>
                {preview.meta.map((chip) => (
                  <Chip key={chip} size='small' label={chip} variant='outlined' />
                ))}
              </Stack>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          {preview?.link && (
            <Button href={preview.link} target='_blank' rel='noreferrer'>
              Visit site
            </Button>
          )}
          {preview?.lat && preview?.lon && (
            <Button href={`https://www.google.com/maps?q=${preview.lat},${preview.lon}`} target='_blank' rel='noreferrer'>
              Open map
            </Button>
          )}
          <Button onClick={() => setPreview(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Page>
  )
}function Student() {
  const [items, setItems] = React.useState([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const defaults = React.useRef({ q: 'university', near: 'London' })

  const insights = React.useMemo(
    () => [
      {
        label: 'Universities & colleges indexed',
        value: '138',
        helper: 'Aggregated from Hipolabs with borough-level enrichment.',
        icon: <SchoolOutlinedIcon fontSize='small' />,
      },
      {
        label: 'Student support hubs',
        value: '72',
        helper: 'Libraries, study centres, and innovation labs from Overpass.',
        icon: <LibraryBooksIcon fontSize='small' />,
        tone: 'secondary',
      },
      {
        label: 'Data quality',
        value: 'High',
        helper: 'Updated weekly with deduplicated institution metadata.',
        icon: <AutoAwesomeIcon fontSize='small' />,
        tone: 'warning',
      },
    ],
    [],
  )

  const runSearch = React.useCallback(async ({ q, near }) => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      if (near) params.set('near', near)
      params.set('type', 'all')
      const data = await fetchJSON(`/api/student/search?${params.toString()}`)
      const mapped = (data?.items || []).map((item) => ({
        id: item.id,
        title: item.title || item.name,
        subtitle: item.subtitle || 'Academic resource',
        link: item.url,
        meta: [formatSource(item.source)],
        source: formatSource(item.source),
      }))
      setItems(mapped)
    } catch (err) {
      setError(formatError(err))
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    runSearch(defaults.current)
  }, [runSearch])

  return (
    <Page
      badge='Knowledge atlas'
      title='Student services'
      description='Track universities, libraries, and learning hubs cultivated from Hipolabs and Overpass for academic relocation planning.'
    >
      <Grid container spacing={2.4}>
        {insights.map((insight) => (
          <Grid item xs={12} md={4} key={insight.label}>
            <InsightCard {...insight} />
          </Grid>
        ))}
        <Grid item xs={12} md={6}>
          <Paper
            sx={{
              position: 'relative',
              overflow: 'hidden',
              p: { xs: 3.2, md: 3.8 },
              borderRadius: 4,
              height: '100%',
              display: 'grid',
              gap: 1.6,
              background: (theme) =>
                `linear-gradient(140deg, ${alpha(theme.palette.secondary.main, 0.28)}, ${alpha('#0f172a', 0.88)})`,
              color: '#f8fafc',
              border: (theme) => `1px solid ${alpha(theme.palette.secondary.main, 0.45)}`,
              boxShadow: (theme) => `0 32px 65px ${alpha(theme.palette.secondary.main, 0.32)}`,
              '&::before': {
                content: '""',
                position: 'absolute',
                inset: '-30% 35% auto -25%',
                background: 'radial-gradient(circle, rgba(255,255,255,0.35), transparent 65%)',
                opacity: 0.6,
              },
            }}
          >
            <Typography variant='subtitle2' sx={{ letterSpacing: 0.4, color: 'rgba(226,232,240,0.75)' }}>
              Relocation tip
            </Typography>
            <Typography variant='h5' fontWeight={700}>
              Map dual campus coverage before investing
            </Typography>
            <Typography variant='body2' sx={{ color: 'rgba(226,232,240,0.8)' }}>
              Combine a primary university query with nearby study centres to assess shared accommodation and transit options in one view.
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      <SearchBar
        heading='Map academic networks'
        description='Search institutions, maker spaces, and study centres across Greater London.'
        placeholder="Search 'university of london', 'library', 'design school'"
        withLocation
        defaultQuery={defaults.current.q}
        defaultLocation={defaults.current.near}
        actionLabel='Search institutions'
        loading={loading}
        onSubmit={runSearch}
      />
      {error && <Alert severity='error'>{error}</Alert>}
      {!loading && items.length === 0 && !error && (
        <EmptyState title='No education providers found' description='Search a broader theme or broaden the city radius.' />
      )}
      <ResultsGrid
        loading={loading}
        items={items}
        renderItem={(item) => (
          <Grid item xs={12} md={6} lg={4} key={item.id}>
            <ResultCard {...item} />
          </Grid>
        )}
      />
    </Page>
  )
}function Jobs() {
  const [items, setItems] = React.useState([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const defaults = React.useRef({ q: 'software engineer' })

  const insights = React.useMemo(
    () => [
      {
        label: 'Job feeds blended',
        value: '2',
        helper: 'Remotive (remote) + The Muse (on-site/ hybrid).',
        icon: <MergeIcon fontSize='small' />,
      },
      {
        label: 'Average listings refreshed',
        value: '420 / day',
        helper: 'Scraped and deduplicated for London relevance.',
        icon: <UpdateIcon fontSize='small' />,
        tone: 'secondary',
      },
      {
        label: 'Top growing sector',
        value: 'Climate tech',
        helper: 'Measured by 14-day rolling postings.',
        icon: <TrendingUpIcon fontSize='small' />,
        tone: 'warning',
      },
    ],
    [],
  )

  const runSearch = React.useCallback(async ({ q }) => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      const data = await fetchJSON(`/api/jobs/search?${params.toString()}`)
      const mapped = (data?.items || []).map((job) => ({
        id: job.id,
        title: job.title,
        subtitle: [job.company, job.location].filter(Boolean).join(' - ') || 'Location not specified',
        link: job.url,
        meta: [formatSource(job.source)],
        source: formatSource(job.source),
        primaryAction: (
          <Button size='small' variant='contained' href={job.url} target='_blank' rel='noreferrer'>
            Apply
          </Button>
        ),
      }))
      setItems(mapped)
    } catch (err) {
      setError(formatError(err))
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    runSearch(defaults.current)
  }, [runSearch])

  return (
    <Page
      badge='Talent magnet'
      title='Job market radar'
      description='Remotive and The Muse listings tuned to London workforce demands, ready for HR or relocation planning.'
    >
      <Grid container spacing={2.4}>
        {insights.map((insight) => (
          <Grid item xs={12} md={4} key={insight.label}>
            <InsightCard {...insight} />
          </Grid>
        ))}
        <Grid item xs={12} md={6}>
          <Paper
            sx={{
              position: 'relative',
              overflow: 'hidden',
              p: { xs: 3.2, md: 3.8 },
              borderRadius: 4,
              height: '100%',
              display: 'grid',
              gap: 1.6,
              background: (theme) =>
                `linear-gradient(150deg, ${alpha(theme.palette.primary.main, 0.28)}, ${alpha('#0f172a', 0.9)})`,
              color: '#f8fafc',
              border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.45)}`,
              boxShadow: (theme) => `0 34px 68px ${alpha(theme.palette.primary.main, 0.32)}`,
              '&::before': {
                content: '""',
                position: 'absolute',
                inset: '-35% 55% auto -25%',
                background: 'radial-gradient(circle, rgba(255,255,255,0.38), transparent 65%)',
                opacity: 0.5,
              },
            }}
          >
            <Typography variant='subtitle2' sx={{ letterSpacing: 0.4, color: 'rgba(226,232,240,0.75)' }}>
              Quick filter
            </Typography>
            <Typography variant='h5' fontWeight={700}>
              Showcase remote-friendly leadership roles
            </Typography>
            <Typography variant='body2' sx={{ color: 'rgba(226,232,240,0.8)' }}>
              Start from the default "software engineer" search, then branch into design or product leadership roles with one click.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.2} alignItems={{ xs: 'stretch', sm: 'center' }}>
              <Button
                variant='contained'
                color='secondary'
                onClick={() => runSearch({ q: 'head of design' })}
                sx={{ textTransform: 'none', borderRadius: 999 }}
              >
                Find design leads
              </Button>
              <Button
                variant='outlined'
                color='inherit'
                onClick={() => runSearch({ q: 'chief of staff' })}
                sx={{ textTransform: 'none', borderRadius: 999, borderColor: 'rgba(248,250,252,0.6)' }}
              >
                Chief of staff
              </Button>
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      <SearchBar
        heading='Track hiring momentum'
        description='Blend remote and on-site roles to understand the pulse of London hiring.'
        placeholder="Search roles like 'staff engineer', 'product lead', 'ux researcher'"
        defaultQuery={defaults.current.q}
        actionLabel='Search roles'
        loading={loading}
        onSubmit={runSearch}
      />
      {error && <Alert severity='error'>{error}</Alert>}
      {!loading && items.length === 0 && !error && (
        <EmptyState title='No roles matched that search' description='Try a broader keyword or omit seniority filters.' />
      )}
      <ResultsGrid
        loading={loading}
        items={items}
        renderItem={(item) => (
          <Grid item xs={12} md={6} lg={4} key={item.id}>
            <ResultCard {...item} />
          </Grid>
        )}
      />
    </Page>
  )
}function Business() {
  const [items, setItems] = React.useState([])
  const [news, setNews] = React.useState([])
  const [loading, setLoading] = React.useState(false)
  const [newsLoading, setNewsLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [newsError, setNewsError] = React.useState('')
  const defaults = React.useRef({ q: 'innovation', near: 'London' })
  const lastQuery = React.useRef('London')

  const insights = React.useMemo(
    () => [
      {
        label: 'Business POIs indexed',
        value: '3.1k',
        helper: 'Coworking, industrial estates, and HQ relocations.',
        icon: <BusinessCenterIcon fontSize='small' />,
      },
      {
        label: 'Live news sources',
        value: '6 feeds',
        helper: 'Guardian business desk + curated RSS.',
        icon: <NewspaperIcon fontSize='small' />,
        tone: 'secondary',
      },
      {
        label: 'Last refreshed',
        value: '20 mins ago',
        helper: 'Automatic cycle while the backend is online.',
        icon: <AutorenewIcon fontSize='small' />,
        tone: 'warning',
      },
    ],
    [],
  )

  const runSearch = React.useCallback(async ({ q, near }) => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      if (near) params.set('near', near)
      lastQuery.current = near || q || 'London'
      const data = await fetchJSON(`/api/business/search?${params.toString()}`)
      const mapped = (data?.items || []).map((item) => ({
        id: item.id || item.name,
        title: item.name || item.title,
        subtitle: item.address || 'No address provided',
        link: item.link || item.url,
        lat: item.lat,
        lon: item.lon,
        meta: buildBusinessMeta(item),
        source: formatSource(item.source),
      }))
      setItems(mapped)
    } catch (err) {
      setError(formatError(err))
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  const loadNews = React.useCallback(async () => {
    setNewsLoading(true)
    setNewsError('')
    try {
      const searchTerm = (lastQuery.current || 'London').trim() || 'London'
      const primaryParams = new URLSearchParams()
      primaryParams.set('near', searchTerm)

      let data
      try {
        data = await fetchJSON(`/api/business/news?${primaryParams.toString()}`)
      } catch (_primaryError) {
        const fallbackParams = new URLSearchParams()
        fallbackParams.set('q', searchTerm)
        data = await fetchJSON(`/api/news/business?${fallbackParams.toString()}`)
      }

      const mapped = (data?.items || []).map((item, index) => {
        const published = formatDate(item.published_at || item.date)
        const summary = item.summary ? (item.summary.length > 160 ? `${item.summary.slice(0, 157)}...` : item.summary) : null
        return {
          id: item.id || item.url || `news-${index}`,
          title: item.title,
          subtitle: summary || 'Latest headline',
          link: item.url,
          meta: [published, formatSource(item.source)],
          source: formatSource(item.source),
        }
      })
      setNews(mapped)
    } catch (err) {
      setNewsError(formatError(err))
      setNews([])
    } finally {
      setNewsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    runSearch(defaults.current)
  }, [runSearch])

  React.useEffect(() => {
    loadNews()
  }, [loadNews])

  return (
    <Page
      badge='Commercial intelligence'
      title='Business vantage'
      description='Coworking, industrial sites, and breaking news to fuel commercial strategy across Greater London.'
    >
      <Grid container spacing={2.4}>
        {insights.map((insight) => (
          <Grid item xs={12} md={4} key={insight.label}>
            <InsightCard {...insight} />
          </Grid>
        ))}
        <Grid item xs={12} md={6}>
          <Paper
            sx={{
              position: 'relative',
              overflow: 'hidden',
              p: { xs: 3.2, md: 3.8 },
              borderRadius: 4,
              height: '100%',
              display: 'grid',
              gap: 1.6,
              background: (theme) =>
                `linear-gradient(150deg, ${alpha(theme.palette.secondary.main, 0.3)}, ${alpha('#0b1220', 0.92)})`,
              color: '#f8fafc',
              border: (theme) => `1px solid ${alpha(theme.palette.secondary.main, 0.48)}`,
              boxShadow: (theme) => `0 34px 70px ${alpha(theme.palette.secondary.main, 0.32)}`,
              '&::before': {
                content: '""',
                position: 'absolute',
                inset: '-35% 45% auto -25%',
                background: 'radial-gradient(circle, rgba(255,255,255,0.35), transparent 65%)',
                opacity: 0.55,
              },
            }}
          >
            <Typography variant='subtitle2' sx={{ letterSpacing: 0.4, color: 'rgba(226,232,240,0.75)' }}>
              Playbook
            </Typography>
            <Typography variant='h5' fontWeight={700}>
              Pair location scouting with sentiment tracking
            </Typography>
            <Typography variant='body2' sx={{ color: 'rgba(226,232,240,0.8)' }}>
              Run a physical query (e.g. "innovation" + a borough) then refresh the news feed to pull the latest articles tied to that district.
            </Typography>
            <Button
              variant='outlined'
              color='inherit'
              onClick={loadNews}
              startIcon={newsLoading ? <CircularProgress size={16} color='inherit' /> : <AutorenewIcon fontSize='small' />}
              sx={{ textTransform: 'none', borderRadius: 999, borderColor: 'rgba(248,250,252,0.6)' }}
            >
              Refresh headlines
            </Button>
          </Paper>
        </Grid>
      </Grid>

      <SearchBar
        heading='Analyse commercial corridors'
        description='Search for innovation clusters, logistics hubs, and finance districts by keyword and borough.'
        placeholder="Search 'coworking', 'industrial estate', 'accelerator'"
        withLocation
        defaultQuery={defaults.current.q}
        defaultLocation={defaults.current.near}
        actionLabel='Search locations'
        loading={loading}
        onSubmit={runSearch}
      />
      {error && <Alert severity='error'>{error}</Alert>}
      {!loading && items.length === 0 && !error && (
        <EmptyState
          title='No business locations found'
          description='Try searching by borough, sector (e.g. fintech, logistics), or remove the near filter.'
        />
      )}
      <ResultsGrid
        loading={loading}
        items={items}
        renderItem={(item) => (
          <Grid item xs={12} md={6} lg={4} key={item.id}>
            <ResultCard {...item} />
          </Grid>
        )}
      />

      <Paper
        sx={{
          position: 'relative',
          overflow: 'hidden',
          p: { xs: 3.2, md: 4 },
          borderRadius: 4,
          display: 'grid',
          gap: 2.2,
          border: (theme) => `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.14 : 0.32)}`,
          background: (theme) =>
            theme.palette.mode === 'light'
              ? `linear-gradient(135deg, ${alpha(theme.palette.primary.light, 0.18)}, #ffffff)`
              : `linear-gradient(135deg, ${alpha('#101827', 0.85)}, ${alpha('#050b17', 0.92)})`,
          boxShadow: (theme) => `0 36px 70px ${alpha(theme.palette.primary.main, 0.2)}`,
        }}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ xs: 'flex-start', md: 'center' }}>
          <Typography variant='h6' fontWeight={700}>
            Market headlines for {lastQuery.current}
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Button
            onClick={loadNews}
            disabled={newsLoading}
            startIcon={newsLoading ? <CircularProgress size={16} /> : <AutorenewIcon fontSize='small' />}
            sx={{ textTransform: 'none', borderRadius: 999 }}
          >
            Refresh news
          </Button>
        </Stack>
        {newsError && <Alert severity='error'>{newsError}</Alert>}
        {!newsLoading && news.length === 0 && !newsError && (
          <EmptyState title='No recent articles' description='Refresh to pull the latest from Guardian or RSS sources.' />
        )}
        <ResultsGrid
          loading={newsLoading}
          items={news}
          skeletonCount={3}
          renderItem={(article) => (
            <Grid item xs={12} md={6} key={article.id}>
              <ResultCard {...article} />
            </Grid>
          )}
        />
      </Paper>
    </Page>
  )
}function Admin({ pendingProgress, pendingLoading, onRefreshPending, onRefreshMine }) {
  const [query, setQuery] = React.useState('')
  const [rows, setRows] = React.useState(sampleAdminRows)
  const [reviewNotes, setReviewNotes] = React.useState({})
  const [processingVisitId, setProcessingVisitId] = React.useState(null)
  const [reviewMessage, setReviewMessage] = React.useState(null)
  const [allProgress, setAllProgress] = React.useState(INITIAL_TOUR_PROGRESS)
  const [allLoading, setAllLoading] = React.useState(false)

  const refreshAll = React.useCallback(async () => {
    setAllLoading(true)
    try {
      const data = await authFetchJSON('/api/tourism/progress?scope=all&limit=200')
      setAllProgress(ensureTourProgress(data))
    } catch {
      setAllProgress(INITIAL_TOUR_PROGRESS)
    } finally {
      setAllLoading(false)
    }
  }, [])

  React.useEffect(() => {
    refreshAll()
  }, [refreshAll])

  const pendingSummary = React.useMemo(() => summarizeTourProgress(pendingProgress), [pendingProgress])
  const queueVisits = pendingSummary.visits
  const pendingVisitCount = queueVisits.length

  const allSummary = React.useMemo(() => summarizeTourProgress(allProgress), [allProgress])
  const approvedVisitCount = allSummary.approvedVisits.length
  const rejectedVisitCount = allSummary.rejectedVisits.length
  const totalPointsAwarded = allSummary.totalPoints

  const insights = React.useMemo(
    () => [
      {
        label: 'Tour submissions pending',
        value: pendingVisitCount.toString(),
        helper: 'Awaiting photo evidence checks before points can be released.',
        icon: <AssignmentTurnedInIcon fontSize='small' />,
        tone: pendingVisitCount > 0 ? 'warning' : 'secondary',
      },
      {
        label: 'Journeys approved',
        value: approvedVisitCount.toString(),
        helper: 'Explorers rewarded with experience points.',
        icon: <CheckCircleIcon fontSize='small' />,
        tone: approvedVisitCount > 0 ? 'success' : 'info',
      },
      {
        label: 'Points awarded',
        value: `${totalPointsAwarded} pts`,
        helper: rejectedVisitCount > 0 ? `${rejectedVisitCount} submissions declined.` : 'All submissions rewarded so far.',
        icon: <TrendingUpIcon fontSize='small' />,
        tone: totalPointsAwarded > 0 ? 'success' : 'secondary',
      },
    ],
    [approvedVisitCount, pendingVisitCount, rejectedVisitCount, totalPointsAwarded],
  )

  const handleSearch = (event) => {
    event.preventDefault()
    const value = query.trim().toLowerCase()
    if (!value) {
      setRows(sampleAdminRows)
      return
    }
    setRows(
      sampleAdminRows.filter(
        (row) =>
          row.name.toLowerCase().includes(value) ||
          row.category.toLowerCase().includes(value) ||
          row.status.toLowerCase().includes(value),
      ),
    )
  }

  const handleUpdateNote = React.useCallback((visitId, value) => {
    setReviewNotes((prev) => ({ ...prev, [visitId]: value }))
  }, [setReviewNotes])

  const handleDecision = React.useCallback(
    async (visitId, decision) => {
      if (!visitId || !['approve', 'reject'].includes(decision)) return
      setProcessingVisitId(visitId)
      try {
        const payload = {
          status: decision === 'approve' ? 'approved' : 'rejected',
          adminNote: reviewNotes[visitId] || '',
        }
        if (decision === 'approve') {
          payload.points = TOUR_POINTS_PER_APPROVAL
        }
        await authFetchJSON(`/api/tourism/visits/${visitId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        setReviewNotes((prev) => {
          const next = { ...prev }
          delete next[visitId]
          return next
        })
        if (onRefreshPending) await onRefreshPending()
        await refreshAll()
        if (onRefreshMine) await onRefreshMine()
        setReviewMessage(
          decision === 'approve'
            ? { text: 'Visit approved and points awarded.', severity: 'success' }
            : { text: 'Visit rejected. The explorer will be notified.', severity: 'warning' },
        )
      } catch (err) {
        setReviewMessage({ text: err.message || 'Failed to update visit.', severity: 'error' })
      } finally {
        setProcessingVisitId(null)
      }
    },
    [onRefreshPending, refreshAll, onRefreshMine, reviewNotes],
  )

  React.useEffect(() => {
    if (!reviewMessage) return
    const timeout = window.setTimeout(() => setReviewMessage(null), 4200)
    return () => window.clearTimeout(timeout)
  }, [reviewMessage])

  return (
    <Page
      badge='Operations'
      title='Administration console'
      description='A launchpad for governance workflows, approval pipelines, and audit-friendly content management.'
    >
      <Grid container spacing={2.4}>
        {insights.map((insight) => (
          <Grid item xs={12} md={4} key={insight.label}>
            <InsightCard {...insight} />
          </Grid>
        ))}
      </Grid>

      <Paper
        component='form'
        onSubmit={handleSearch}
        sx={{
          position: 'relative',
          overflow: 'hidden',
          p: { xs: 3.2, md: 3.6 },
          borderRadius: 4,
          display: 'grid',
          gap: 2.4,
          border: (theme) => `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.16 : 0.32)}`,
          background: (theme) =>
            theme.palette.mode === 'light'
              ? `linear-gradient(140deg, ${alpha(theme.palette.primary.light, 0.24)}, #ffffff)`
              : `linear-gradient(140deg, ${alpha('#101827', 0.8)}, ${alpha('#050b17', 0.92)})`,
          boxShadow: (theme) => `0 34px 70px ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.2 : 0.32)}`,
          '&::before': {
            content: '""',
            position: 'absolute',
            inset: '-30% 45% auto -25%',
            background: 'radial-gradient(circle, rgba(255,255,255,0.35), transparent 65%)',
            opacity: 0.45,
          },
        }}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', md: 'center' }}>
          <TextField
            size='small'
            label='Filter records'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            sx={{
              flex: 1,
              '& .MuiOutlinedInput-root': {
                borderRadius: 3,
                '& fieldset': { borderColor: alpha('#2563eb', 0.25) },
                '&:hover fieldset': { borderColor: alpha('#2563eb', 0.55) },
                '&.Mui-focused fieldset': { borderColor: '#2563eb' },
              },
            }}
            placeholder='e.g. innovation, logistics, education'
          />
          <Stack direction='row' spacing={1}>
            <Button type='submit' variant='contained' sx={{ textTransform: 'none', borderRadius: 999 }}>
              Search
            </Button>
            <Button variant='outlined' sx={{ textTransform: 'none', borderRadius: 999 }}>
              Add record
            </Button>
            <Button variant='outlined' sx={{ textTransform: 'none', borderRadius: 999 }}>
              Export CSV
            </Button>
         </Stack>
       </Stack>
        <Typography variant='body2' color='text.secondary'>
          Use filters to surface datasets ready for review or archive. Search by status, category, or keyword.
        </Typography>
      </Paper>

      <Paper
        sx={{
          mt: 3.2,
          p: { xs: 3.2, md: 3.6 },
          borderRadius: 4,
          position: 'relative',
          overflow: 'hidden',
          display: 'grid',
          gap: 1.8,
          border: (theme) => `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.16 : 0.28)}`,
          background: (theme) =>
            theme.palette.mode === 'light'
              ? `linear-gradient(145deg, ${alpha(theme.palette.primary.light, 0.18)}, rgba(248,250,252,0.94))`
              : `linear-gradient(145deg, ${alpha('#0f172a', 0.82)}, rgba(15,23,42,0.82))`,
          boxShadow: (theme) => `0 32px 64px ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.18 : 0.32)}`,
        }}
      >
        {(pendingLoading || allLoading) && (
          <LinearProgress
            variant='indeterminate'
            sx={{ position: 'absolute', top: 0, left: 0, right: 0, borderRadius: 0, opacity: 0.55 }}
          />
        )}
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.2} alignItems={{ xs: 'flex-start', md: 'center' }}>
          <Typography variant='h6' fontWeight={700}>
            Tour submission queue
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Stack direction='row' spacing={1} flexWrap='wrap'>
            <Chip size='small' label={`${pendingVisitCount} pending`} color='warning' variant='outlined' sx={{ borderRadius: 999 }} />
            <Chip size='small' label={`${approvedVisitCount} approved`} color='success' variant='outlined' sx={{ borderRadius: 999 }} />
            <Chip size='small' label={`${rejectedVisitCount} rejected`} color='error' variant='outlined' sx={{ borderRadius: 999 }} />
          </Stack>
        </Stack>
        <Typography variant='body2' color='text.secondary'>
          Review explorer submissions, verify their photo evidence, and decide whether to award experience points.
        </Typography>
        {reviewMessage && (
          <Alert severity={reviewMessage.severity} onClose={() => setReviewMessage(null)} sx={{ borderRadius: 3 }}>
            {reviewMessage.text}
          </Alert>
        )}
        {queueVisits.length === 0 ? (
          <Stack spacing={1.6}>
            <EmptyState
              title='Nothing waiting in the queue'
              description='All submitted journeys have been reviewed. Fresh uploads will appear here automatically.'
            />
            {approvedVisitCount > 0 && (
              <Stack spacing={0.8}>
                <Typography variant='subtitle2'>Recent approvals</Typography>
                <Stack direction='row' spacing={1} flexWrap='wrap' useFlexGap>
                  {allSummary.approvedVisits.slice(0, 4).map((visit) => (
                    <Chip
                      key={`approved-${visit.id}`}
                      label={`${visit.place} • ${formatDate(visit.approvedAt || visit.reviewedAt || visit.submittedAt)}`}
                      color='success'
                      variant='outlined'
                      sx={{ borderRadius: 999 }}
                    />
                  ))}
                </Stack>
              </Stack>
            )}
          </Stack>
        ) : (
          <Stack spacing={1.8}>
            {queueVisits.map((visit) => {
              const defaultReward =
                typeof visit.points === 'number' && visit.points > 0 ? visit.points : TOUR_POINTS_PER_APPROVAL
              const isProcessing = processingVisitId === visit.id
              const disabled = pendingLoading || isProcessing
              return (
                <Box
                  key={visit.id}
                  sx={{
                    p: { xs: 2.4, md: 2.8 },
                    borderRadius: 3,
                    display: 'grid',
                    gap: 1.2,
                    backgroundColor: (theme) =>
                      alpha(theme.palette.background.paper, theme.palette.mode === 'light' ? 0.75 : 0.25),
                    border: (theme) => `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.12 : 0.26)}`,
                  }}
                >
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'flex-start', sm: 'center' }}>
                  <Typography variant='subtitle1' fontWeight={600}>
                    {visit.place}
                  </Typography>
                  <Box sx={{ flex: 1 }} />
                  <Chip size='small' label='Awaiting review' color='warning' sx={{ borderRadius: 999 }} />
                </Stack>
                {visit.userName && (
                  <Typography variant='caption' color='text.secondary'>
                    Submitted by {visit.userName}
                  </Typography>
                )}
                  <Typography variant='caption' color='text.secondary'>
                    Submitted {formatDate(visit.submittedAt)}
                  </Typography>
                  <Stack direction='row' spacing={1} flexWrap='wrap'>
                    <Chip size='small' label={`Reward: ${defaultReward} pts`} color='success' variant='outlined' sx={{ borderRadius: 999 }} />
                    <Chip
                      size='small'
                      label={`${Array.isArray(visit.photos) ? visit.photos.length : 0} photos`}
                      variant='outlined'
                      sx={{ borderRadius: 999 }}
                    />
                  </Stack>
                  {visit.notes && (
                    <Typography variant='body2' color='text.secondary'>
                      "{visit.notes}"
                    </Typography>
                  )}
                  {Array.isArray(visit.photos) && visit.photos.length > 0 && (
                    <Stack direction='row' spacing={1.2} flexWrap='wrap' useFlexGap>
                      {visit.photos.map((photo, index) => (
                        <Box
                          component='img'
                          key={`${visit.id}-pending-photo-${index}`}
                          src={photo}
                          alt={`Submitted proof ${index + 1} for ${visit.place}`}
                          loading='lazy'
                          sx={{
                            width: 140,
                            height: 95,
                            objectFit: 'cover',
                            borderRadius: 2,
                            border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.24)}`,
                          }}
                        />
                      ))}
                    </Stack>
                  )}
                  <TextField
                    label='Admin notes (optional)'
                    value={reviewNotes[visit.id] || ''}
                    onChange={(event) => handleUpdateNote(visit.id, event.target.value)}
                    multiline
                    minRows={2}
                    placeholder='Share feedback or context for the explorer'
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: 3,
                      },
                    }}
                  />
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    alignItems={{ xs: 'stretch', sm: 'center' }}
                  >
                    <Button
                      variant='contained'
                      color='success'
                      startIcon={isProcessing ? <CircularProgress size={16} /> : <CheckCircleIcon fontSize='small' />}
                      disabled={disabled}
                      onClick={() => handleDecision(visit.id, 'approve')}
                      sx={{ textTransform: 'none', borderRadius: 999 }}
                    >
                      Approve & award {defaultReward} pts
                    </Button>
                    <Button
                      variant='outlined'
                      color='error'
                      disabled={disabled}
                      onClick={() => handleDecision(visit.id, 'reject')}
                      sx={{ textTransform: 'none', borderRadius: 999 }}
                    >
                      Reject submission
                    </Button>
                  </Stack>
                </Box>
              )
            })}
          </Stack>
        )}
      </Paper>

      <Grid container spacing={2.4}>
        {rows.map((row) => (
          <Grid item xs={12} md={6} key={row.id}>
            <Paper
              sx={{
                position: 'relative',
                overflow: 'hidden',
                p: { xs: 3.2, md: 3.6 },
                borderRadius: 4,
                display: 'grid',
                gap: 1.6,
                height: '100%',
                background: (theme) =>
                  theme.palette.mode === 'light'
                    ? `linear-gradient(150deg, ${alpha(theme.palette.primary.main, 0.12)} 0%, rgba(255,255,255,0.92) 70%)`
                    : `linear-gradient(150deg, ${alpha('#0f172a', 0.82)} 0%, rgba(15,23,42,0.65) 70%)`,
                border: (theme) => `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.18 : 0.32)}`,
                boxShadow: (theme) => `0 30px 60px ${alpha(theme.palette.primary.main, 0.22)}`,
                '&::before': {
                  content: '""',
                  position: 'absolute',
                  inset: '-32% 48% auto -18%',
                  background: 'radial-gradient(circle, rgba(37,99,235,0.22), transparent 65%)',
                },
              }}
            >
              <Stack spacing={0.6}>
                <Typography variant='h6' fontWeight={700}>
                  {row.name}
                </Typography>
                <Typography variant='body2' color='text.secondary'>
                  {row.description}
                </Typography>
              </Stack>
              <Stack direction='row' spacing={1} flexWrap='wrap'>
                <Chip size='small' label={row.category} color='primary' variant='outlined' />
                <Chip size='small' label={`Status: ${row.status}`} />
              </Stack>
              <Stack direction='row' spacing={1}>
                <Button size='small' variant='contained' sx={{ textTransform: 'none', borderRadius: 999 }}>
                  Open workflow
                </Button>
                <Button size='small' variant='outlined' sx={{ textTransform: 'none', borderRadius: 999 }}>
                  Archive
                </Button>
              </Stack>
            </Paper>
          </Grid>
        ))}
      </Grid>
    </Page>
  )
}

function Transport() {
  const theme = useTheme()
  const [transitMeta, setTransitMeta] = React.useState({})
  const [transitStatuses, setTransitStatuses] = React.useState({})
  const [transitStops, setTransitStops] = React.useState({})
  const [poiData, setPoiData] = React.useState({})
  const [selectedLayers, setSelectedLayers] = React.useState({
    tube: true,
    bus: false,
    'bike-share': false,
    restaurants: false,
    hotels: false,
    business: false,
  })
  const [loadingLayers, setLoadingLayers] = React.useState({})
  const [layerErrors, setLayerErrors] = React.useState({})
  const [globalError, setGlobalError] = React.useState('')

  React.useEffect(() => {
    let cancelled = false
    fetchJSON('/api/transit')
      .then((data) => {
        if (cancelled) return
        const meta = {}
        const statuses = {}
        const modes = Array.isArray(data?.modes) ? data.modes : []
        modes.forEach((mode) => {
          if (!mode?.mode) return
          meta[mode.mode] = mode
        })
        const statusEntries = Array.isArray(data?.statuses) ? data.statuses : []
        statusEntries.forEach((entry) => {
          if (!entry?.mode) return
          statuses[entry.mode] = entry.status
        })
        setTransitMeta(meta)
        setTransitStatuses(statuses)
      })
      .catch((err) => {
        if (cancelled) return
        setGlobalError(formatError(err))
      })
    return () => {
      cancelled = true
    }
  }, [])

  const layerDefs = React.useMemo(
    () => [
      {
        key: 'tube',
        label: transitMeta.tube?.label || 'London Underground',
        description: 'Primary Underground interchanges across the capital.',
        type: 'transit',
        color: '#0039A6',
      },
      {
        key: 'bus',
        label: transitMeta.bus?.label || 'Bus network',
        description: 'High-frequency TfL bus stops in central London.',
        type: 'transit',
        color: '#DC241F',
      },
      {
        key: 'bike-share',
        label: transitMeta['bike-share']?.label || 'Bike share',
        description: 'Santander Cycles docks with predicted restock windows.',
        type: 'transit',
        color: '#E2231A',
      },
      {
        key: 'restaurants',
        label: 'Restaurants',
        description: 'Dining and hospitality venues from the tourism index.',
        type: 'poi',
        color: '#0ea5e9',
      },
      {
        key: 'hotels',
        label: 'Hotels',
        description: 'Accommodation inventory drawn from OSM and partner feeds.',
        type: 'poi',
        color: '#6366f1',
      },
      {
        key: 'business',
        label: 'Business hubs',
        description: 'Coworking clusters and corporate anchors across London.',
        type: 'poi',
        color: '#f59e0b',
      },
    ],
    [transitMeta],
  )

  const layerColorMap = React.useMemo(() => {
    const mapping = {}
    layerDefs.forEach((layer) => {
      mapping[layer.key] = layer.color
    })
    return mapping
  }, [layerDefs])

  const handleToggle = (key) => (event) => {
    const value = event.target.checked
    setSelectedLayers((prev) => ({ ...prev, [key]: value }))
  }

  const fetchTransitStops = React.useCallback(
    async (mode) => {
      setLoadingLayers((prev) => ({ ...prev, [mode]: true }))
      try {
        const data = await fetchJSON(`/api/transit/${mode}/stops`)
        const stops = (data?.stops || [])
          .map((stop, index) => {
            const latRaw = stop.location?.lat ?? stop.lat
            const lonRaw = stop.location?.lon ?? stop.lon
            const lat = Number(latRaw)
            const lon = Number(lonRaw)
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
            return {
              ...stop,
              id: stop.id || `${mode}-stop-${index}`,
              lat,
              lon,
            }
          })
          .filter(Boolean)
        setTransitStops((prev) => ({ ...prev, [mode]: stops }))
        setLayerErrors((prev) => ({ ...prev, [mode]: '' }))
      } catch (err) {
        setLayerErrors((prev) => ({ ...prev, [mode]: formatError(err) }))
      } finally {
        setLoadingLayers((prev) => ({ ...prev, [mode]: false }))
      }
    },
    [],
  )

  const fetchPoiLayer = React.useCallback(
    async (layer) => {
      setLoadingLayers((prev) => ({ ...prev, [layer]: true }))
      try {
        let endpoint = ''
        if (layer === 'restaurants') endpoint = '/api/tourism/search?type=restaurant'
        if (layer === 'hotels') endpoint = '/api/tourism/search?type=hotel'
        if (layer === 'business') endpoint = '/api/business/search?near=London'
        const data = endpoint ? await fetchJSON(endpoint) : { items: [] }
        const items = (data?.items || [])
          .map((item, index) => {
            const latRaw = item.lat ?? item.location?.lat
            const lonRaw = item.lon ?? item.location?.lon
            const lat = Number(latRaw)
            const lon = Number(lonRaw)
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
            return {
              id: item.id || item.name || `${layer}-${index}`,
              title: item.title || item.name,
              subtitle: item.address || item.subtitle || '',
              link: item.link || item.url || null,
              lat,
              lon,
              source: formatSource(item.source),
            }
          })
          .filter(Boolean)
          .slice(0, 80)
        setPoiData((prev) => ({ ...prev, [layer]: items }))
        setLayerErrors((prev) => ({ ...prev, [layer]: '' }))
      } catch (err) {
        setLayerErrors((prev) => ({ ...prev, [layer]: formatError(err) }))
      } finally {
        setLoadingLayers((prev) => ({ ...prev, [layer]: false }))
      }
    },
    [],
  )

  React.useEffect(() => {
    layerDefs.forEach((layer) => {
      if (!selectedLayers[layer.key]) return
      if (layer.type === 'transit') {
        if (transitStops[layer.key] === undefined && !loadingLayers[layer.key]) {
          fetchTransitStops(layer.key)
        }
      } else {
        if (poiData[layer.key] === undefined && !loadingLayers[layer.key]) {
          fetchPoiLayer(layer.key)
        }
      }
    })
  }, [layerDefs, selectedLayers, transitStops, poiData, loadingLayers, fetchTransitStops, fetchPoiLayer])

  const counts = React.useMemo(() => {
    const result = {}
    layerDefs.forEach((layer) => {
      result[layer.key] =
        layer.type === 'transit'
          ? (transitStops[layer.key] || []).length
          : (poiData[layer.key] || []).length
    })
    return result
  }, [layerDefs, transitStops, poiData])

  const markers = React.useMemo(() => {
    const list = []
    layerDefs.forEach((layer) => {
      if (!selectedLayers[layer.key]) return
      if (layer.type === 'transit') {
        (transitStops[layer.key] || []).forEach((stop) => {
          list.push({
            id: `${layer.key}-${stop.id}`,
            layerKey: layer.key,
            name: stop.name,
            lat: stop.lat,
            lon: stop.lon,
            description: stop.routes?.length ? stop.routes.join(', ') : null,
            extra: stop.capacity ? `Capacity ${stop.capacity}` : null,
            link: stop.link || null,
            type: layer.type,
            source: 'Transit',
          })
        })
      } else {
        (poiData[layer.key] || []).forEach((item) => {
          list.push({
            id: `${layer.key}-${item.id}`,
            layerKey: layer.key,
            name: item.title,
            lat: item.lat,
            lon: item.lon,
            description: item.subtitle,
            link: item.link,
            type: layer.type,
            source: item.source,
          })
        })
      }
    })
    return list
  }, [layerDefs, selectedLayers, transitStops, poiData])

  const hasActiveLayer = React.useMemo(() => Object.values(selectedLayers).some(Boolean), [selectedLayers])
  const anyLoading = React.useMemo(() => Object.values(loadingLayers).some(Boolean), [loadingLayers])
  const center = React.useMemo(() => [51.5074, -0.1278], [])

  return (
    <Page
      badge='Mobility layer'
      title='City mobility map'
      description='Layer transportation nodes with hospitality and business points to plan the next journey through London.'
    >
      {globalError && <Alert severity='error'>{globalError}</Alert>}
      <Grid container spacing={2.4}>
        <Grid item xs={12} md={4}>
          <Paper
            sx={{
              position: 'relative',
              overflow: 'hidden',
              p: { xs: 3.2, md: 3.6 },
              borderRadius: 4,
              display: 'grid',
              gap: 2.6,
              border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.16 : 0.32)}`,
              background: theme.palette.mode === 'light'
                ? `linear-gradient(150deg, ${alpha(theme.palette.primary.light, 0.2)}, rgba(248,250,252,0.95))`
                : `linear-gradient(150deg, ${alpha('#0f172a', 0.82)}, rgba(15,23,42,0.75))`,
              boxShadow: `0 34px 70px ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.18 : 0.32)}`,
              '&::before': {
                content: '""',
                position: 'absolute',
                inset: '-30% 45% auto -20%',
                background: 'radial-gradient(circle, rgba(37,99,235,0.22), transparent 65%)',
              },
            }}
          >
            <Stack spacing={1}>
              <Typography variant='subtitle2' sx={{ letterSpacing: 0.4 }}>
                Layer controls
              </Typography>
              <Typography variant='body2' color='text.secondary'>
                Toggle the datasets you want to explore on the map. Transit layers render larger nodes, while hospitality and business stay compact.
              </Typography>
            </Stack>
            <Stack spacing={1.6}>
              {layerDefs.map((layer) => {
                const selected = Boolean(selectedLayers[layer.key])
                const count = counts[layer.key] || 0
                const status = transitStatuses[layer.key]
                const loading = Boolean(loadingLayers[layer.key])
                const error = layerErrors[layer.key]
                return (
                  <Box
                    key={layer.key}
                    sx={{
                      p: 1.9,
                      borderRadius: 3,
                      border: `1px solid ${alpha(layer.color, selected ? 0.5 : 0.18)}`,
                      background: `linear-gradient(135deg, ${alpha(layer.color, selected ? 0.24 : 0.08)}, ${alpha('#0f172a', 0.05)})`,
                      boxShadow: `0 18px 32px ${alpha(layer.color, 0.18)}`,
                    }}
                  >
                    <Stack spacing={1.2}>
                      <Stack direction='row' justifyContent='space-between' alignItems='center' spacing={1.6}>
                        <Stack direction='row' spacing={1.2} alignItems='center'>
                          <Switch size='small' checked={selected} onChange={handleToggle(layer.key)} />
                          <Box
                            sx={{
                              width: 12,
                              height: 12,
                              borderRadius: '50%',
                              backgroundColor: layer.color,
                              boxShadow: `0 0 0 2px ${alpha(layer.color, 0.3)}`,
                            }}
                          />
                          <Typography variant='subtitle2' fontWeight={600}>
                            {layer.label}
                          </Typography>
                        </Stack>
                        <Chip
                          size='small'
                          label={count}
                          sx={{
                            fontWeight: 600,
                            backgroundColor: alpha(layer.color, selected ? 0.24 : 0.12),
                            color: selected ? layer.color : alpha(layer.color, 0.9),
                            borderRadius: 999,
                          }}
                        />
                      </Stack>
                      <Typography variant='body2' color='text.secondary'>
                        {layer.description}
                      </Typography>
                      {layer.type === 'transit' && status && (
                        <Chip
                          size='small'
                          label={status.message}
                          sx={{
                            width: 'fit-content',
                            backgroundColor:
                              status.level === 'busy'
                                ? alpha('#f97316', 0.18)
                                : status.level === 'reduced'
                                ? alpha('#6366f1', 0.18)
                                : alpha('#22c55e', 0.22),
                            color:
                              status.level === 'busy'
                                ? '#b45309'
                                : status.level === 'reduced'
                                ? '#4338ca'
                                : '#15803d',
                          }}
                        />
                      )}
                      {loading && <LinearProgress sx={{ height: 4, borderRadius: 999 }} />}
                      {error && (
                        <Typography variant='caption' color='error'>
                          {error}
                        </Typography>
                      )}
                    </Stack>
                  </Box>
                )
              })}
            </Stack>
            <Divider />
            <Stack spacing={0.8}>
              <Typography variant='subtitle2'>Legend</Typography>
              <Typography variant='body2' color='text.secondary'>
                Combine multiple datasets to reveal coverage gaps, last-mile options, and late-night hospitality corridors within the square mile.
              </Typography>
            </Stack>
          </Paper>
        </Grid>
        <Grid item xs={12} md={8}>
          <Paper
            sx={{
              position: 'relative',
              overflow: 'hidden',
              p: { xs: 2.2, md: 2.8 },
              borderRadius: 4,
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: 1.6,
              border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.16 : 0.3)}`,
              background: theme.palette.mode === 'light'
                ? `linear-gradient(140deg, ${alpha('#e2e8f0', 0.55)}, #ffffff)`
                : `linear-gradient(140deg, ${alpha('#0b1220', 0.85)}, ${alpha('#050b17', 0.95)})`,
              boxShadow: `0 36px 72px ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.18 : 0.32)}`,
            }}
          >
            <Typography variant='subtitle1' fontWeight={700}>
              Live map
            </Typography>
            <Box sx={{ position: 'relative', flex: 1, minHeight: { xs: 420, md: 540 }, borderRadius: 3, overflow: 'hidden' }}>
              <MapContainer center={center} zoom={12} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
                <TileLayer url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png' attribution='&copy; OpenStreetMap contributors' />
                {markers.map((marker) => {
                  const color = layerColorMap[marker.layerKey] || '#2563eb'
                  return (
                    <CircleMarker
                      key={marker.id}
                      center={[marker.lat, marker.lon]}
                      radius={marker.type === 'transit' ? 7 : 5}
                      pathOptions={{ color, fillColor: color, fillOpacity: 0.85 }}
                    >
                      <Popup>
                        <Stack spacing={0.6}>
                          <Typography variant='subtitle2' fontWeight={700}>
                            {marker.name}
                          </Typography>
                          {marker.description && (
                            <Typography variant='body2' color='text.secondary'>
                              {marker.description}
                            </Typography>
                          )}
                          {marker.extra && (
                            <Typography variant='body2' color='text.secondary'>
                              {marker.extra}
                            </Typography>
                          )}
                          {marker.link && (
                            <Button component='a' href={marker.link} target='_blank' rel='noreferrer' size='small'>
                              View detail
                            </Button>
                          )}
                          {marker.source && (
                            <Typography variant='caption' color='text.secondary'>
                              Source: {marker.source}
                            </Typography>
                          )}
                        </Stack>
                      </Popup>
                    </CircleMarker>
                  )
                })}
              </MapContainer>
              {markers.length === 0 && (
                <Stack
                  spacing={1.4}
                  justifyContent='center'
                  alignItems='center'
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    background: theme.palette.mode === 'light'
                      ? `linear-gradient(165deg, ${alpha('#94a3b8', 0.2)}, rgba(241,245,249,0.92))`
                      : `linear-gradient(165deg, ${alpha('#0f172a', 0.78)}, rgba(15,23,42,0.65))`,
                    color: theme.palette.mode === 'light' ? '#0b1220' : '#e2e8f0',
                    textAlign: 'center',
                    px: 3.2,
                  }}
                >
                  {hasActiveLayer && anyLoading ? (
                    <>
                      <CircularProgress size={24} />
                      <Typography variant='body2'>Fetching data for the active layers...</Typography>
                    </>
                  ) : (
                    <>
                      <Typography variant='body1' fontWeight={600}>
                        Toggle a layer to see it on the map
                      </Typography>
                      <Typography variant='body2' color='text.secondary'>
                        Use the switches on the left to activate transit, restaurants, hotels, or business overlays.
                      </Typography>
                    </>
                  )}
                </Stack>
              )}
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Page>
  )
}

function Uploads() {
  const [items, setItems] = React.useState([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const token = React.useMemo(() => localStorage.getItem('smartcity:token'), [])

  const load = React.useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError('')
    try {
      const data = await authFetchJSON('/api/uploads/mine')
      setItems(data?.items || [])
    } catch (err) {
      setError(formatError(err))
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [token])

  React.useEffect(() => {
    load()
  }, [load])

  const insights = React.useMemo(() => {
    const latest = items.reduce((acc, item) => {
      const created = new Date(item.created_at || item.createdAt || 0).getTime()
      return created > acc ? created : acc
    }, 0)
    return [
      {
        label: 'Assets stored',
        value: items.length.toString(),
        helper: 'Served via the Node static layer.',
        icon: <CloudUploadIcon fontSize='small' />,
      },
      {
        label: 'Latest upload',
        value: latest ? formatDate(latest) : 'Not yet',
        helper: 'Timestamps mirror the backend database.',
        icon: <ScheduleIcon fontSize='small' />,
        tone: 'secondary',
      },
      {
        label: 'Direct CDN links',
        value: 'Enabled',
        helper: 'Copy URLs for presentation prototypes.',
        icon: <LinkIcon fontSize='small' />,
        tone: 'warning',
      },
    ]
  }, [items])

  if (!token) {
    return (
      <Page badge='Assets' title='Uploads'>
        <Alert severity='info'>Log in to manage your uploaded assets.</Alert>
      </Page>
    )
  }

  return (
    <Page
      badge='Assets'
      title='Asset library'
      description='Files uploaded through the Smart City backend stream directly from the Node static layer.'
    >
      <Grid container spacing={2.4}>
        {insights.map((insight) => (
          <Grid item xs={12} md={4} key={insight.label}>
            <InsightCard {...insight} />
          </Grid>
        ))}
      </Grid>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.2} justifyContent={{ xs: 'flex-start', sm: 'flex-end' }}>
        <Button
          onClick={load}
          disabled={loading}
          startIcon={loading ? <CircularProgress size={16} /> : <UploadFileIcon />}
        >
          Refresh uploads
        </Button>
      </Stack>
      {error && <Alert severity='error'>{error}</Alert>}
      {!loading && items.length === 0 && !error && (
        <EmptyState
          icon={<UploadFileIcon fontSize='large' />}
          title='No uploads yet'
          description='Upload an avatar or general image from the admin console to showcase assets here.'
        />
      )}
      <Grid container spacing={2.4}>
        {loading
          ? Array.from({ length: 4 }).map((_, idx) => (
              <Grid item xs={12} md={6} lg={4} key={'upload-skeleton-' + idx}>
                <Paper sx={{ p: { xs: 2.6, md: 3 }, borderRadius: 3 }}>
                  <Skeleton variant='rectangular' height={220} sx={{ borderRadius: 2 }} />
                  <Skeleton variant='text' sx={{ mt: 1.5, width: '60%' }} />
                  <Skeleton variant='text' width='40%' />
                </Paper>
              </Grid>
            ))
          : items.map((img) => (
              <Grid item xs={12} md={6} lg={4} key={img.id}>
                <Paper
                  sx={{
                    p: { xs: 2.6, md: 3 },
                    borderRadius: 3,
                    display: 'grid',
                    gap: 1.4,
                    height: '100%',
                    background: (theme) => alpha(theme.palette.secondary.main, theme.palette.mode === 'light' ? 0.08 : 0.22),
                  }}
                >
                  <Box
                    component='img'
                    src={img.url}
                    alt={img.title || 'Upload'}
                    sx={{ width: '100%', height: 220, objectFit: 'cover', borderRadius: 2 }}
                  />
                  <Stack spacing={0.5}>
                    <Typography variant='subtitle1' fontWeight={600}>
                      {img.title || 'Untitled'}
                    </Typography>
                    <Typography variant='caption' color='text.secondary'>
                      {formatDate(img.created_at || img.createdAt || Date.now())}
                    </Typography>
                  </Stack>
                  <Stack direction='row' spacing={1}>
                    <Button size='small' href={img.url} target='_blank' rel='noreferrer'>
                      Open
                    </Button>
                    <Button size='small' onClick={() => copyToClipboard(img.url)}>
                      Copy URL
                    </Button>
                  </Stack>
                </Paper>
              </Grid>
            ))}
      </Grid>
    </Page>
  )
}function Login() {
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error || 'Login failed')
      if (data?.token) localStorage.setItem('smartcity:token', data.token)
      if (data?.user) {
        localStorage.setItem(
          'smartcity:user',
          JSON.stringify({
            id: data.user.id,
            name: data.user.name,
            email: data.user.email,
            role: data.user.role || 'user',
            avatarUrl: data.user.avatar_url || null,
          }),
        )
      }
      window.location.href = '/'
    } catch (err) {
      setError(formatError(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthPage
      title='Welcome back'
      subtitle='Authenticate to unlock uploads, personalised dashboards, and administrative flows.'
      onSubmit={submit}
      loading={loading}
      error={error}
      actions={
        <Typography variant='body2' color='text.secondary'>
          New to Smart City? <Button component={RouterLink} to='/signup'>Create an account</Button>
        </Typography>
      }
    >
      <TextField label='Email' type='email' fullWidth required value={email} onChange={(e) => setEmail(e.target.value)} />
      <TextField label='Password' type='password' fullWidth required value={password} onChange={(e) => setPassword(e.target.value)} />
      <Button type='submit' variant='contained' disabled={loading} fullWidth startIcon={loading ? <CircularProgress size={16} /> : <CheckCircleIcon />}>
        Log in
      </Button>
    </AuthPage>
  )
}

function Signup() {
  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error || 'Signup failed')
      window.location.href = '/login'
    } catch (err) {
      setError(formatError(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthPage
      title='Create your account'
      subtitle='Set up a profile to manage favourites, uploads, and administrative tools.'
      onSubmit={submit}
      loading={loading}
      error={error}
      actions={
        <Typography variant='body2' color='text.secondary'>
          Already registered? <Button component={RouterLink} to='/login'>Log in</Button>
        </Typography>
      }
    >
      <TextField label='Full name' fullWidth required value={name} onChange={(e) => setName(e.target.value)} />
      <TextField label='Email' type='email' fullWidth required value={email} onChange={(e) => setEmail(e.target.value)} />
      <TextField
        label='Password'
        type='password'
        fullWidth
        required
        inputProps={{ minLength: 6 }}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <Button type='submit' variant='contained' disabled={loading} fullWidth startIcon={loading ? <CircularProgress size={16} /> : <CheckCircleIcon />}>
        Create account
      </Button>
    </AuthPage>
  )
}

function AvatarDialog({ open, onClose, onSaved }) {
  const [url, setUrl] = React.useState('')
  const fileRef = React.useRef(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const theme = useTheme()

  const saveUrl = async () => {
    if (!url.trim()) return
    setLoading(true)
    setError('')
    try {
      const data = await authFetchJSON('/api/users/me/avatar-url', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarUrl: url.trim() }),
      })
      if (data?.user) {
        onSaved?.({
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          role: data.user.role || 'user',
          avatarUrl: data.user.avatar_url || null,
        })
        setUrl('')
        onClose?.()
      }
    } catch (err) {
      setError(formatError(err))
    } finally {
      setLoading(false)
    }
  }

  const upload = async (file) => {
    if (!file) return
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('smartcity:token')
      const form = new FormData()
      form.append('avatar', file)
      const response = await fetch(`${API_BASE}/api/users/me/avatar`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      })
      const contentType = response.headers.get('content-type') || ''
      const data = contentType.includes('json') ? await response.json() : await response.text()
      if (!response.ok) {
        throw new Error((data && data.error) || (typeof data === 'string' ? data : 'Upload failed'))
      }
      if (data?.user) {
        onSaved?.({
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          role: data.user.role || 'user',
          avatarUrl: data.user.avatar_url || null,
        })
        onClose?.()
      }
    } catch (err) {
      setError(formatError(err))
    } finally {
      setLoading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth='sm'
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 4,
          border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.2 : 0.35)}`,
          background: theme.palette.mode === 'light'
            ? `linear-gradient(135deg, ${alpha(theme.palette.primary.light, 0.22)}, #ffffff)`
            : `linear-gradient(135deg, ${alpha('#111b2f', 0.9)}, ${alpha('#050b17', 0.95)})`,
          boxShadow: `0 45px 90px ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.2 : 0.45)}`,
        },
      }}
    >
      {loading && <LinearProgress sx={{ position: 'absolute', inset: 0, height: 3, borderRadius: '4px 4px 0 0' }} />}
      <DialogTitle sx={{ pb: 0 }}>
        <Stack spacing={0.6}>
          <Typography variant='h6' fontWeight={800}>
            Personalise your presence
          </Typography>
          <Typography variant='body2' color='text.secondary'>
            Upload a fresh avatar or point to an existing URL. We cache images under 5MB.
          </Typography>
        </Stack>
      </DialogTitle>
      <DialogContent dividers sx={{ pt: 3.2 }}>
        <Stack spacing={2.2}>
          {error && <Alert severity='error'>{error}</Alert>}
          <TextField
            label='Avatar URL'
            placeholder='https://...'
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            fullWidth
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 3,
                '& fieldset': { borderColor: alpha(theme.palette.primary.main, 0.2) },
                '&:hover fieldset': { borderColor: theme.palette.primary.main },
                '&.Mui-focused fieldset': { borderColor: theme.palette.primary.main },
              },
            }}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.2} alignItems={{ xs: 'stretch', sm: 'center' }}>
            <Button
              onClick={() => fileRef.current?.click()}
              disabled={loading}
              variant='outlined'
              startIcon={<UploadFileIcon />}
            >
              Upload from device
            </Button>
            <Typography variant='body2' color='text.secondary'>
              JPG, PNG, WebP, or GIF  -  Max 5MB
            </Typography>
          </Stack>
          <input
            ref={fileRef}
            type='file'
            accept='image/*'
            style={{ display: 'none' }}
            onChange={(e) => upload(e.target.files?.[0] || null)}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2.2 }}>
        <Button onClick={onClose} disabled={loading}>
          Close
        </Button>
        <Button
          onClick={saveUrl}
          variant='contained'
          disabled={loading}
          startIcon={loading ? <CircularProgress size={16} /> : <CheckCircleIcon />}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  )
}
function Page({ badge, title, description, actions = null, children }) {
  const theme = useTheme()

  return (
    <Stack spacing={{ xs: 4, md: 6 }}>
      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: { xs: 4, md: 5 },
          px: { xs: 3, md: 5 },
          py: { xs: 3.8, md: 5 },
          border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.16 : 0.32)}`,
          background: theme.palette.mode === 'light'
            ? `linear-gradient(120deg, ${alpha(theme.palette.primary.light, 0.35)} 0%, ${alpha('#ffffff', 0.88)} 60%, #ffffff 100%)`
            : `linear-gradient(120deg, ${alpha('#101827', 0.82)} 0%, ${alpha('#050b17', 0.92)} 60%)`,
          boxShadow:
            theme.palette.mode === 'light'
              ? `0 40px 80px ${alpha(theme.palette.primary.main, 0.18)}`
              : `0 40px 80px ${alpha('#000000', 0.38)}`,
          display: 'grid',
          gap: { xs: 3, md: 3.5 },
          '&::before': {
            content: '""',
            position: 'absolute',
            inset: -1,
            background: `radial-gradient(circle at 18% -10%, ${alpha(theme.palette.secondary.main, 0.4)} 0%, transparent 55%)`,
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            backgroundImage: `linear-gradient(90deg, ${alpha('#ffffff', theme.palette.mode === 'light' ? 0.16 : 0.08)} 1px, transparent 1px), linear-gradient(0deg, ${alpha('#ffffff', theme.palette.mode === 'light' ? 0.16 : 0.08)} 1px, transparent 1px)`,
            backgroundSize: '220px 220px',
            opacity: theme.palette.mode === 'light' ? 0.2 : 0.12,
          },
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={{ xs: 3, md: 4 }}
          justifyContent='space-between'
          alignItems={{ md: 'center' }}
          sx={{ position: 'relative', zIndex: 1 }}
        >
          <Stack spacing={2} sx={{ maxWidth: { md: 640 } }}>
            {badge && (
              <Chip
                label={badge}
                sx={{
                  width: 'fit-content',
                  px: 2.2,
                  py: 0.5,
                  fontWeight: 600,
                  letterSpacing: 0.5,
                  borderRadius: 16,
                  backgroundColor: alpha(theme.palette.secondary.main, theme.palette.mode === 'light' ? 0.16 : 0.32),
                  color: theme.palette.mode === 'light' ? theme.palette.secondary.dark : theme.palette.secondary.light,
                }}
              />
            )}
            <Typography variant='h3' fontWeight={800} sx={{ lineHeight: { xs: 1.15, md: 1.05 } }}>
              {title}
            </Typography>
            {description && (
              <Typography sx={{ maxWidth: 520, color: alpha(theme.palette.text.primary, 0.72) }}>
                {description}
              </Typography>
            )}
          </Stack>
          {actions && (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.2}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              sx={{
                backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === 'light' ? 0.8 : 0.2),
                borderRadius: 24,
                px: { xs: 2, sm: 2.4 },
                py: { xs: 1.2, sm: 1.4 },
                border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.2 : 0.35)}`,
                boxShadow: `0 18px 35px ${alpha(theme.palette.primary.main, 0.18)}`,
              }}
            >
              {actions}
            </Stack>
          )}
        </Stack>
      </Box>
      <Stack spacing={{ xs: 3, md: 4.5 }}>{children}</Stack>
    </Stack>
  )
}
function SearchBar({
  heading = "Search the dataset",
  description = "Combine filters to focus the most relevant entries.",
  placeholder,
  withType = false,
  typeOptions = [],
  defaultQuery = '',
  defaultType = 'all',
  withLocation = false,
  defaultLocation = 'London',
  actionLabel = 'Search',
  loading = false,
  onSubmit,
}) {
  const theme = useTheme()
  const [query, setQuery] = React.useState(defaultQuery)
  const [type, setType] = React.useState(defaultType)
  const [near, setNear] = React.useState(defaultLocation)

  React.useEffect(() => {
    setQuery(defaultQuery)
  }, [defaultQuery])

  React.useEffect(() => {
    setType(defaultType)
  }, [defaultType])

  React.useEffect(() => {
    setNear(defaultLocation)
  }, [defaultLocation])

  const handleSubmit = (event) => {
    event.preventDefault()
    onSubmit?.({ q: query.trim(), type, near: near.trim() })
  }

  const fieldSx = {
    '& .MuiOutlinedInput-root': {
      borderRadius: 18,
      backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === 'light' ? 0.9 : 0.18),
      transition: 'box-shadow .25s ease, border-color .25s ease',
      '& fieldset': {
        borderColor: 'transparent',
      },
      '&:hover fieldset': {
        borderColor: alpha(theme.palette.primary.main, 0.34),
      },
      '&.Mui-focused fieldset': {
        borderColor: theme.palette.primary.main,
      },
      '&.Mui-focused': {
        boxShadow: `0 0 0 3px ${alpha(theme.palette.primary.main, 0.18)}`,
      },
    },
    '& .MuiInputBase-input': {
      py: 1.2,
    },
  }

  const gridColumnsMd = withType && withLocation
    ? 'minmax(240px, 2fr) minmax(180px, 1fr) minmax(180px, 1fr) minmax(160px, 0.8fr)'
    : withType || withLocation
    ? 'minmax(240px, 2fr) minmax(200px, 1fr) minmax(160px, 0.8fr)'
    : 'minmax(240px, 2fr) minmax(180px, 0.8fr)'

  return (
    <Paper
      component='form'
      onSubmit={handleSubmit}
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: { xs: 3, md: 4 },
        px: { xs: 3, md: 4 },
        py: { xs: 3, md: 4 },
        border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.14 : 0.32)}`,
        background: theme.palette.mode === 'light'
          ? alpha(theme.palette.primary.main, 0.08)
          : alpha(theme.palette.primary.main, 0.22),
        boxShadow: `0 24px 55px ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.18 : 0.32)}`,
        backdropFilter: 'blur(18px)',
        display: 'grid',
      }}
    >
      <Stack spacing={{ xs: 2.4, md: 3 }} sx={{ position: 'relative', zIndex: 1 }}>
        <Stack spacing={0.6}>
          <Typography variant='subtitle2' fontWeight={700} color='text.primary'>
            {heading}
          </Typography>
          <Typography variant='body2' color='text.secondary'>
            {description}
          </Typography>
        </Stack>
        <Box
          sx={{
            display: 'grid',
            gap: { xs: 1.2, md: 1.6 },
            gridTemplateColumns: { md: gridColumnsMd },
            alignItems: 'center',
          }}
        >
          <TextField
            placeholder={placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            size='small'
            label='Keyword'
            sx={fieldSx}
            InputProps={{
              startAdornment: (
                <InputAdornment position='start'>
                  <SearchRoundedIcon fontSize='small' />
                </InputAdornment>
              ),
            }}
          />
          {withType && (
            <TextField
              select
              size='small'
              label='Type'
              value={type}
              onChange={(e) => setType(e.target.value)}
              sx={fieldSx}
            >
              {typeOptions.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
          )}
          {withLocation && (
            <TextField
              value={near}
              onChange={(e) => setNear(e.target.value)}
              size='small'
              label='Near'
              placeholder='London'
              sx={fieldSx}
            />
          )}
          <Button
            type='submit'
            variant='contained'
            disabled={loading}
            startIcon={loading ? <CircularProgress size={16} /> : <SearchRoundedIcon />}
            sx={{
              borderRadius: 999,
              px: { xs: 2.6, md: 3 },
              py: 1.4,
              justifySelf: { md: 'flex-end' },
              minHeight: 48,
              textTransform: 'none',
              fontWeight: 600,
            }}
          >
            {loading ? 'Searching...' : actionLabel}
          </Button>
        </Box>
        {loading && (
          <LinearProgress
            color='primary'
            sx={{
              height: 3,
              borderRadius: 999,
              backgroundColor: alpha(theme.palette.primary.main, 0.2),
            }}
          />
        )}
      </Stack>
    </Paper>
  )
}
function ResultsGrid({ loading, items, renderItem, skeletonCount = 6 }) {
  const theme = useTheme()

  return (
    <Grid container spacing={2.6}>
      {loading
        ? Array.from({ length: skeletonCount }).map((_, idx) => (
            <Grid item xs={12} md={6} lg={4} key={'skeleton-' + idx}>
              <Paper
                sx={{
                  p: { xs: 2.6, md: 3 },
                  borderRadius: 4,
                  border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.16 : 0.28)}`,
                  background: theme.palette.mode === 'light'
                    ? `linear-gradient(135deg, ${alpha('#eef2ff', 0.65)}, ${alpha('#ffffff', 0.8)})`
                    : `linear-gradient(135deg, ${alpha('#111b2f', 0.65)}, ${alpha('#0b1220', 0.9)})`,
                  boxShadow: `0 28px 55px ${alpha(theme.palette.primary.main, 0.16)}`,
                  display: 'grid',
                  gap: 1.3,
                }}
              >
                <Skeleton variant='text' width='62%' sx={{ bgcolor: alpha(theme.palette.primary.main, 0.18) }} />
                <Skeleton variant='text' width='82%' sx={{ bgcolor: alpha(theme.palette.primary.main, 0.12) }} />
                <Skeleton variant='rectangular' height={118} sx={{ borderRadius: 3, bgcolor: alpha(theme.palette.primary.main, 0.08) }} />
                <Skeleton variant='text' width='48%' sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1) }} />
              </Paper>
            </Grid>
          ))
        : items.map(renderItem)}
    </Grid>
  )
}
function InsightCard({ icon = null, label, value, helper, tone = 'primary' }) {
  const theme = useTheme()
  const palette = theme.palette[tone] || theme.palette.primary

  return (
    <Paper
      sx={{
        position: 'relative',
        overflow: 'hidden',
        p: { xs: 2.8, md: 3.2 },
        borderRadius: 4,
        height: '100%',
        display: 'grid',
        gap: 1.2,
        alignContent: 'flex-start',
        background: `linear-gradient(135deg, ${alpha(palette.main, theme.palette.mode === 'light' ? 0.16 : 0.26)}, ${alpha(palette.main, theme.palette.mode === 'light' ? 0.05 : 0.18)})`,
        border: `1px solid ${alpha(palette.main, theme.palette.mode === 'light' ? 0.28 : 0.4)}`,
        boxShadow: `0 30px 60px ${alpha(palette.main, 0.22)}`,
        color: theme.palette.mode === 'light' ? palette.dark : palette.contrastText,
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: '-30% auto auto -25%',
          width: 180,
          height: 180,
          background: `radial-gradient(circle, ${alpha(palette.light || palette.main, 0.5)} 0%, transparent 65%)`,
          opacity: 0.6,
        },
      }}
    >
      <Stack direction='row' spacing={1.2} alignItems='center' sx={{ position: 'relative', zIndex: 1 }}>
        {icon && (
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 14,
              display: 'grid',
              placeItems: 'center',
              backgroundColor: alpha(palette.contrastText, 0.12),
              color: palette.contrastText,
              border: `1px solid ${alpha(palette.contrastText, 0.24)}`,
            }}
          >
            {icon}
          </Box>
        )}
        <Typography variant='body2' sx={{ color: alpha(palette.contrastText, 0.8) }}>
          {label}
        </Typography>
      </Stack>
      <Typography variant='h4' fontWeight={800} sx={{ position: 'relative', zIndex: 1 }}>
        {value}
      </Typography>
      {helper && (
        <Typography variant='body2' sx={{ color: alpha(palette.contrastText, 0.75), position: 'relative', zIndex: 1 }}>
          {helper}
        </Typography>
      )}
    </Paper>
  )
}
function EmptyState({ icon, title, description }) {
  return (
    <Paper
      sx={{
        position: 'relative',
        overflow: 'hidden',
        p: { xs: 3.4, md: 4.2 },
        borderRadius: 4,
        border: (theme) => `1px dashed ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.3 : 0.45)}`,
        background: (theme) =>
          theme.palette.mode === 'light'
            ? alpha(theme.palette.primary.light, 0.18)
            : alpha(theme.palette.primary.main, 0.24),
        display: 'grid',
        gap: 1.2,
        justifyItems: 'center',
        textAlign: 'center',
        boxShadow: (theme) => `0 24px 55px ${alpha(theme.palette.primary.main, 0.18)}`,
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at top, rgba(255,255,255,0.45), transparent 55%)',
        },
      }}
    >
      {icon && <Box sx={{ color: 'primary.main', mb: 1.2, position: 'relative', zIndex: 1 }}>{icon}</Box>}
      <Typography variant='h6' fontWeight={700} sx={{ position: 'relative', zIndex: 1 }}>
        {title}
      </Typography>
      {description && (
        <Typography color='text.secondary' sx={{ maxWidth: 520, position: 'relative', zIndex: 1 }}>
          {description}
        </Typography>
      )}
    </Paper>
  )
}
function AuthPage({ title, subtitle, onSubmit, loading, error, actions, children }) {
  const theme = useTheme()
  return (
    <Box
      sx={{
        position: 'relative',
        display: 'grid',
        placeItems: 'center',
        minHeight: '72vh',
        py: { xs: 6, md: 8 },
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: 0,
          background: theme.palette.mode === 'light'
            ? `radial-gradient(circle at top, ${alpha(theme.palette.primary.light, 0.35)} 0%, transparent 55%)`
            : `radial-gradient(circle at top, ${alpha(theme.palette.primary.main, 0.35)} 0%, transparent 55%)`,
        },
      }}
    >
      <Paper
        component='form'
        onSubmit={onSubmit}
        sx={{
          position: 'relative',
          overflow: 'hidden',
          width: '100%',
          maxWidth: 460,
          px: { xs: 3.2, md: 4 },
          py: { xs: 3.2, md: 4.4 },
          borderRadius: { xs: 4, md: 5 },
          display: 'grid',
          gap: 2.2,
          border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.18 : 0.32)}`,
          background: theme.palette.mode === 'light'
            ? `linear-gradient(140deg, ${alpha(theme.palette.primary.light, 0.22)} 0%, #ffffff 60%)`
            : `linear-gradient(140deg, ${alpha('#101827', 0.8)} 0%, ${alpha('#050b17', 0.92)} 60%)`,
          boxShadow: `0 40px 80px ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.2 : 0.35)}`,
        }}
      >
        {loading && (
          <LinearProgress
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 3,
              borderRadius: '0 0 12px 12px',
            }}
          />
        )}
        <Stack spacing={1} sx={{ position: 'relative', zIndex: 1 }}>
          <Typography variant='h5' fontWeight={800}>
            {title}
          </Typography>
          {subtitle && (
            <Typography color='text.secondary' variant='body2'>
              {subtitle}
            </Typography>
          )}
        </Stack>
        {error && <Alert severity='error'>{error}</Alert>}
        <Stack spacing={1.6}>{children}</Stack>
        {actions && (
          <Box sx={{ color: 'text.secondary', fontSize: 14 }}>{actions}</Box>
        )}
      </Paper>
    </Box>
  )
}
const sampleAdminRows = [
  { id: 'row-1', name: 'London Innovation Hub', category: 'Startup', status: 'Active', description: 'Community workspace and accelerator for seed-stage startups in Southbank.' },
  { id: 'row-2', name: 'City Centre Library', category: 'Education', status: 'Active', description: 'Flagship library with extended study hours and dedicated research staff.' },
  { id: 'row-3', name: 'GreenTech Industrial Estate', category: 'Industrial', status: 'Review', description: 'Cluster of logistics and light manufacturing units focused on sustainability.' },
  { id: 'row-4', name: 'Canary Wharf FinTech Lab', category: 'Finance', status: 'Active', description: 'Private R&D lab offering venture scouting and sandbox environments.' },
  { id: 'row-5', name: 'Heathrow Logistics Park', category: 'Logistics', status: 'Planned', description: 'Upcoming distribution park supporting overnight e-commerce delivery routes.' },
  { id: 'row-6', name: 'Riverfront Coworking', category: 'Coworking', status: 'Active', description: 'High-end coworking suites with direct access to river transport links.' },
]

const formatError = (err) => {
  if (err instanceof Error) return err.message || 'Something went wrong'
  return typeof err === 'string' && err ? err : 'Something went wrong'
}

const SOURCE_LABELS = {
  smartcity: 'Smart City',
  nominatim: 'OpenStreetMap',
  overpass: 'OpenStreetMap',
  opentripmap: 'OpenTripMap',
  remotive: 'Remotive',
  themuse: 'The Muse',
  muse: 'The Muse',
  hipolabs: 'Hipolabs',
  guardian: 'The Guardian',
  rss: 'RSS Feed',
}

const formatSource = (source) => {
  if (!source) return SOURCE_LABELS.smartcity
  const key = String(source).toLowerCase()
  if (SOURCE_LABELS[key]) return SOURCE_LABELS[key]
  return source
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

const buildTourismMeta = (tags = {}) => {
  const meta = []
  if (tags.cuisine) meta.push(titleCase(tags.cuisine))
  if (tags.amenity) meta.push(titleCase(tags.amenity))
  if (tags.tourism) meta.push(titleCase(tags.tourism))
  if (tags.stars) meta.push(`${tags.stars} star`)
}

const buildBusinessMeta = (item) => {
  const meta = []
  if (item.tags?.office) meta.push(titleCase(item.tags.office))
  if (item.tags?.amenity) meta.push(titleCase(item.tags.amenity))
  if (item.tags?.industrial) meta.push(titleCase(item.tags.industrial))
  if (item.source) meta.push(formatSource(item.source))
  return meta.filter(Boolean)
}

const titleCase = (value) =>
  String(value || '')
    .split(/[,;]+/)[0]
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())

const formatDate = (value) => {
  if (!value) return 'Just now'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recent'
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

const copyToClipboard = async (text) => {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text)
      return
    }
  } catch {
    /* fallback below */
  }
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  try {
    document.execCommand('copy')
  } finally {
    document.body.removeChild(textarea)
  }
}











































