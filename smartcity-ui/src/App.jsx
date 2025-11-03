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
import TuneIcon from '@mui/icons-material/Tune'
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn'
import CloudDoneIcon from '@mui/icons-material/CloudDone'
import CloudUploadIcon from '@mui/icons-material/CloudUpload'
import ScheduleIcon from '@mui/icons-material/Schedule'
import LinkIcon from '@mui/icons-material/Link'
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

export default function App() {
  const [mode, setMode] = useLocal('smartcity:mode', 'light')
  const [user, setUser] = useLocal('smartcity:user', null)
  const [avatarOpen, setAvatarOpen] = React.useState(false)
  const theme = React.useMemo(() => getTheme(mode), [mode])
  const navigate = useNavigate()

  const handleLogout = React.useCallback(() => {
    localStorage.removeItem('smartcity:token')
    localStorage.removeItem('smartcity:user')
    setUser(null)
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
          <Route path='/' element={<Home />} />
          <Route path='/tourism' element={<Tourism />} />
          <Route path='/student' element={<Student />} />
          <Route path='/jobs' element={<Jobs />} />
          <Route path='/business' element={<Business />} />
          <Route path='/transport' element={<Transport />} />
          <Route
            path='/admin'
            element={
              user?.role === 'admin' ? (
                <Admin />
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

function Home() {
  const theme = useTheme()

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
    },
    {
      title: 'Talent pipeline',
      description: 'Blend university reach and graduate outcomes to forecast your hiring supply.',
      to: '/student',
    },
    {
      title: 'Business outlook',
      description: 'Track sentiment, relocations, and breaking headlines that shift London\'s economy.',
      to: '/business',
    },
    {
      title: 'Job radar',
      description: 'Merge remote-friendly and on-site listings to spot opportunity gaps before they open.',
      to: '/jobs',
    },
    {
      title: 'Mobility map',
      description: 'Combine transit options with nearby hospitality and commerce layers on a live map.',
      to: '/transport',
    },
  ]

  const takeaways = [
    'Designed mobile-first: glide from phone to boardroom displays without losing fidelity.',
    'Powered by live tourism, jobs, business, and student datasets orchestrated in the backend.',
    'Role-aware access keeps the admin console secure while analysts explore the canvas.',
  ]

  return (
    <Stack spacing={{ xs: 6, md: 8 }}>
      <Paper
        sx={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: { xs: 3, md: 4 },
          p: { xs: 4, md: 6 },
          display: 'grid',
          gap: { xs: 4, md: 6 },
          background: theme.palette.mode === 'light'
            ? `radial-gradient(circle at top left, ${alpha(theme.palette.primary.main, 0.28)} 0%, transparent 55%), linear-gradient(140deg, ${alpha(
                theme.palette.primary.main,
                0.92,
              )} 0%, ${alpha('#0f172a', 0.9)} 55%)`
            : `linear-gradient(155deg, ${alpha('#0f172a', 0.65)} 0%, ${alpha('#020617', 0.92)} 65%)`,
          color: '#f8fafc',
        }}
      >
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={{ xs: 4, lg: 6 }} alignItems={{ lg: 'center' }}>
          <Stack spacing={3} sx={{ maxWidth: { lg: 560 }, zIndex: 1 }}>
            <Chip
              label='London Nexus'
              sx={{
                width: 'fit-content',
                bgcolor: alpha(theme.palette.secondary.main, 0.2),
                color: '#f8fafc',
                px: 2,
              }}
            />
            <Typography variant='h2' fontWeight={800} sx={{ lineHeight: 1.1 }}>
              A calmer way to read London\'s pulse.
            </Typography>
            <Typography sx={{ color: alpha('#e2e8f0', 0.88), maxWidth: 520 }}>
              London Nexus wraps the city\'s tourism, jobs, talent, and business data into a single responsive surface.
              It feels at home on mobile and sings on the big screen.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', sm: 'center' }}>
              <Button
                component={RouterLink}
                to='/business'
                variant='contained'
                endIcon={<ArrowForwardIcon />}
                sx={{ minWidth: 200 }}
              >
                Launch experience
              </Button>
              <Button component={RouterLink} to='/tourism' variant='outlined' color='inherit'>
                View tourism feed
              </Button>
            </Stack>
          </Stack>
          <Box
            sx={{
              flex: 1,
              minHeight: { xs: 220, md: 280 },
              borderRadius: 4,
              backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.2), rgba(15,23,42,0.65)), url(${imageHero})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              boxShadow: `0 30px 60px ${alpha('#020617', 0.6)}`,
            }}
          />
        </Stack>
        <Grid container spacing={2} sx={{ zIndex: 1 }}>
          {stats.map((stat) => (
            <Grid item xs={12} sm={4} key={stat.label}>
              <Box
                sx={{
                  px: 2,
                  py: 2.2,
                  borderRadius: 3,
                  backgroundColor: alpha('#0f172a', 0.4),
                  border: `1px solid ${alpha('#38bdf8', 0.2)}`,
                }}
              >
                <Typography variant='h4' fontWeight={800}>
                  {stat.value}
                </Typography>
                <Typography variant='body2' sx={{ color: alpha('#e2e8f0', 0.8) }}>
                  {stat.label}
                </Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Paper>

      <Grid container spacing={2.4}>
        {modules.map((module) => (
          <Grid item xs={12} sm={6} lg={3} key={module.title}>
            <Paper
              sx={{
                p: { xs: 3, md: 3.5 },
                height: '100%',
                display: 'grid',
                gap: 2,
                background: alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.06 : 0.18),
                border: `1px solid ${alpha(theme.palette.primary.main, 0.16)}`,
              }}
            >
              <Stack spacing={1}>
                <Typography variant='h6' fontWeight={700}>
                  {module.title}
                </Typography>
                <Typography variant='body2' color='text.secondary'>
                  {module.description}
                </Typography>
              </Stack>
              <Button
                component={RouterLink}
                to={module.to}
                variant='outlined'
                endIcon={<ArrowForwardIcon />}
                sx={{ justifySelf: 'flex-start' }}
              >
                Open module
              </Button>
            </Paper>
          </Grid>
        ))}
      </Grid>

      <Paper
        sx={{
          borderRadius: { xs: 3, md: 4 },
          p: { xs: 4, md: 5 },
          display: 'grid',
          gap: { xs: 2.5, md: 3 },
          background: theme.palette.mode === 'light'
            ? alpha(theme.palette.secondary.main, 0.08)
            : alpha(theme.palette.secondary.main, 0.22),
        }}
      >
        <Typography variant='h5' fontWeight={700}>
          Why teams choose London Nexus
        </Typography>
        <Stack spacing={1.5}>
          {takeaways.map((line) => (
            <Stack key={line} direction='row' spacing={1.2} alignItems='flex-start'>
              <CheckCircleIcon color='primary' fontSize='small' sx={{ mt: '2px' }} />
              <Typography variant='body2' color='text.secondary'>
                {line}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Paper>

      <Paper
        sx={{
          p: { xs: 4, md: 5 },
          borderRadius: { xs: 3, md: 4 },
          backgroundImage: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.22)}, rgba(15,23,42,0.82)), url(${imageNight})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          color: '#f8fafc',
          display: 'grid',
          gap: 2.4,
        }}
      >
        <Typography variant='h4' fontWeight={800}>
          Built to impress on every screen.
        </Typography>
        <Typography sx={{ maxWidth: 520 }}>
          From stakeholder demos on the go to executive briefings on 4K displays, the interface adapts fluidly. Swap
          modes, curate datasets, and control admin tooling with the confidence of a polished brand.
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', sm: 'center' }}>
          <Button component={RouterLink} to='/signup' variant='contained' sx={{ minWidth: 180 }}>
            Create an account
          </Button>
          <Button component={RouterLink} to='/uploads' variant='outlined' color='inherit'>
            Explore uploads
          </Button>
        </Stack>
      </Paper>
    </Stack>
  )
}function Tourism() {
  const [items, setItems] = React.useState([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [preview, setPreview] = React.useState(null)
  const defaults = React.useRef({ q: 'restaurants', type: 'all', near: 'London' })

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
    setLoading(true)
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
      setLoading(false)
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
              p: { xs: 3, md: 3.5 },
              borderRadius: 3,
              height: '100%',
              display: 'grid',
              gap: 1.6,
              backgroundImage: 'linear-gradient(135deg, rgba(14,23,42,0.85), rgba(59,130,246,0.45))',
              color: '#f8fafc',
            }}
          >
            <Typography variant='subtitle2' sx={{ letterSpacing: 0.4 }}>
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
                onClick={() =>
                  runSearch({ q: 'gallery', type: 'all', near: 'Shoreditch' })
                }
              >
                Load art crawl
              </Button>
              <Button variant='outlined' color='inherit' onClick={() => setPreview(null)}>
                Clear preview
              </Button>
            </Stack>
          </Paper>
        </Grid>
      </Grid>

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
        loading={loading}
        onSubmit={runSearch}
      />
      {error && <Alert severity='error'>{error}</Alert>}
      {!loading && items.length === 0 && !error && (
        <EmptyState
          title='No venues matched that search'
          description='Search for hospitality themes (e.g., vegan brunch, design hotel, gallery) or adjust the radius.'
        />
      )}
      <ResultsGrid
        loading={loading}
        items={items}
        renderItem={(item) => (
          <Grid item xs={12} md={6} lg={4} key={item.id}>
            <ResultCard
              {...item}
              primaryAction={
                <Button size='small' onClick={() => setPreview(item)}>
                  Quick preview
                </Button>
              }
            />
          </Grid>
        )}
      />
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
              p: { xs: 3, md: 3.5 },
              borderRadius: 3,
              height: '100%',
              display: 'grid',
              gap: 1.4,
              background: alpha('#1e293b', 0.9),
              color: '#f8fafc',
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
              p: { xs: 3, md: 3.5 },
              borderRadius: 3,
              height: '100%',
              display: 'grid',
              gap: 1.4,
              background: alpha('#0f172a', 0.92),
              color: '#f8fafc',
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
              <Button variant='contained' color='secondary' onClick={() => runSearch({ q: 'head of design' })}>
                Find design leads
              </Button>
              <Button variant='outlined' color='inherit' onClick={() => runSearch({ q: 'chief of staff' })}>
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
      const params = new URLSearchParams()
      params.set('near', lastQuery.current)
      const data = await fetchJSON(`/api/business/news?${params.toString()}`)
      const mapped = (data?.items || []).map((item) => {
        const published = formatDate(item.published_at || item.date)
        const summary = item.summary ? (item.summary.length > 160 ? `${item.summary.slice(0, 157)}...` : item.summary) : null
        return {
          id: item.id,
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
              p: { xs: 3, md: 3.5 },
              borderRadius: 3,
              height: '100%',
              display: 'grid',
              gap: 1.5,
              backgroundImage: 'linear-gradient(120deg, rgba(15,23,42,0.9), rgba(22,78,99,0.6))',
              color: '#f8fafc',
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

      <Paper sx={{ p: { xs: 3, md: 4 }, borderRadius: 3, display: 'grid', gap: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ xs: 'flex-start', md: 'center' }}>
          <Typography variant='h6' fontWeight={700}>
            Market headlines for {lastQuery.current}
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Button onClick={loadNews} disabled={newsLoading} startIcon={newsLoading ? <CircularProgress size={16} /> : <AutorenewIcon fontSize='small' />}>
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
}function Admin() {
  const [query, setQuery] = React.useState('')
  const [rows, setRows] = React.useState(sampleAdminRows)

  const insights = React.useMemo(
    () => [
      { label: 'Workflow automations', value: '8', helper: 'Deployable directly from the console.', icon: <TuneIcon fontSize='small' /> },
      { label: 'Pending reviews', value: rows.filter((r) => r.status === 'Review').length.toString(), helper: 'Awaiting governance sign-off.', icon: <AssignmentTurnedInIcon fontSize='small' />, tone: 'secondary' },
      { label: 'Asset coverage', value: '100%', helper: 'Uploads mirrored to the public CDN node.', icon: <CloudDoneIcon fontSize='small' />, tone: 'warning' },
    ],
    [rows],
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
          p: { xs: 3, md: 3.5 },
          borderRadius: 3,
          display: 'grid',
          gap: 2,
          border: (theme) => `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.14 : 0.24)}`,
          background: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.05 : 0.2),
        }}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', md: 'center' }}>
          <TextField
            size='small'
            label='Filter records'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            sx={{ flex: 1 }}
            placeholder='e.g. innovation, logistics, education'
          />
          <Stack direction='row' spacing={1}>
            <Button type='submit' variant='contained'>
              Search
            </Button>
            <Button variant='outlined'>Add record</Button>
            <Button variant='outlined'>Export CSV</Button>
          </Stack>
        </Stack>
        <Typography variant='body2' color='text.secondary'>
          Use filters to surface datasets ready for review or archive. Search by status, category, or keyword.
        </Typography>
      </Paper>

      <Grid container spacing={2.4}>
        {rows.map((row) => (
          <Grid item xs={12} md={6} key={row.id}>
            <Paper
              sx={{
                p: { xs: 3, md: 3.4 },
                borderRadius: 3,
                display: 'grid',
                gap: 1.4,
                height: '100%',
                background: (theme) =>
                  theme.palette.mode === 'light'
                    ? `linear-gradient(140deg, ${alpha(theme.palette.primary.main, 0.1)} 0%, rgba(255,255,255,0.9) 70%)`
                    : `linear-gradient(140deg, ${alpha('#0f172a', 0.8)} 0%, rgba(15,23,42,0.6) 70%)`,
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
                <Chip size='small' label={`Status â€¢ ${row.status}`} />
              </Stack>
              <Stack direction='row' spacing={1}>
                <Button size='small' variant='contained'>
                  Open workflow
                </Button>
                <Button size='small' variant='outlined'>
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
              p: { xs: 3, md: 3.5 },
              borderRadius: 3,
              display: 'grid',
              gap: 2.4,
              border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.12 : 0.25)}`,
              backgroundColor: alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.05 : 0.18),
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
                      p: 1.8,
                      borderRadius: 2,
                      border: `1px solid ${alpha(layer.color, selected ? 0.45 : 0.16)}`,
                      backgroundColor: alpha(layer.color, selected ? 0.12 : 0.05),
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
              p: { xs: 2, md: 2.5 },
              borderRadius: 3,
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: 1.6,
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
                  spacing={1.2}
                  justifyContent='center'
                  alignItems='center'
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    backgroundColor: alpha('#0f172a', theme.palette.mode === 'light' ? 0.06 : 0.28),
                    color: theme.palette.mode === 'light' ? '#0f172a' : '#e2e8f0',
                    textAlign: 'center',
                    px: 3,
                  }}
                >
                  {hasActiveLayer && anyLoading ? (
                    <>
                      <CircularProgress size={24} />
                      <Typography variant='body2'>Fetching data for the active layers…</Typography>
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
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Profile image</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            Set a public photo via URL or upload a file up to 5MB. Supported formats: JPG, PNG, WebP, GIF.
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label='Avatar URL' placeholder='https://...' value={url} onChange={(e) => setUrl(e.target.value)} fullWidth />
          <Stack direction="row" spacing={1}>
            <Button onClick={() => fileRef.current?.click()} disabled={loading}>
              Upload from device
            </Button>
            <input ref={fileRef} type='file' accept='image/*' style={{ display: 'none' }} onChange={(e) => upload(e.target.files?.[0] || null)} />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Close
        </Button>
        <Button onClick={saveUrl} variant="contained" disabled={loading} startIcon={loading ? <CircularProgress size={16} /> : <CheckCircleIcon />}>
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
      <Paper
        sx={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: { xs: 3, md: 4 },
          px: { xs: 3, md: 5 },
          py: { xs: 4, md: 6 },
          background:
            theme.palette.mode === 'light'
              ? `linear-gradient(140deg, ${alpha(theme.palette.primary.main, 0.12)} 0%, ${alpha('#eef2ff', 0.95)} 60%)`
              : `linear-gradient(140deg, ${alpha('#0f172a', 0.7)} 0%, ${alpha('#1e293b', 0.9)} 65%)`,
          color: theme.palette.mode === 'light' ? '#0b1225' : '#f8fafc',
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            inset: '-20% auto auto 55%',
            width: { xs: 200, md: 320 },
            height: { xs: 200, md: 320 },
            background: `radial-gradient(circle, ${alpha(theme.palette.secondary.main, 0.45)}, transparent 60%)`,
            opacity: theme.palette.mode === 'light' ? 0.7 : 0.45,
            filter: 'blur(0px)',
            transform: 'rotate(18deg)',
          }}
        />
        <Stack spacing={2.2} sx={{ position: 'relative', zIndex: 1, maxWidth: 640 }}>
          {badge && (
            <Chip
              label={badge}
              sx={{
                width: 'fit-content',
                fontWeight: 600,
                letterSpacing: 0.4,
                backgroundColor: alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.16 : 0.28),
                color: theme.palette.mode === 'light' ? theme.palette.primary.dark : theme.palette.secondary.light,
              }}
            />
          )}
          <Typography variant='h3' fontWeight={800} sx={{ lineHeight: 1.05 }}>
            {title}
          </Typography>
          {description && (
            <Typography sx={{ maxWidth: 520, color: alpha(theme.palette.mode === 'light' ? '#1e293b' : '#cbd5f5', 0.9) }}>
              {description}
            </Typography>
          )}
          {actions && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.2} alignItems={{ xs: 'stretch', sm: 'center' }}>
              {actions}
            </Stack>
          )}
        </Stack>
      </Paper>
      <Stack spacing={{ xs: 3, md: 4 }}>{children}</Stack>
    </Stack>
  )
}function SearchBar({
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

  return (
    <Paper
      component='form'
      onSubmit={handleSubmit}
      sx={{
        p: { xs: 3, md: 4 },
        borderRadius: 3,
        border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.12 : 0.2)}`,
        background: alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.06 : 0.18),
        display: 'grid',
        gap: { xs: 2.5, md: 3 },
      }}
    >
      <Stack spacing={0.8}>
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
          gap: { xs: 1.25, md: 1.5 },
          gridTemplateColumns: { md: 'repeat(auto-fit, minmax(220px, 1fr))' },
        }}
      >
        <TextField
          placeholder={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          size='small'
          label='Keyword'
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
            SelectProps={{ native: true }}
            label='Type'
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {typeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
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
          />
        )}
        <Button
          type='submit'
          variant='contained'
          disabled={loading}
          startIcon={loading ? <CircularProgress size={16} /> : <SearchRoundedIcon />}
          sx={{
            alignSelf: { xs: 'stretch', md: 'center' },
            justifySelf: { md: 'flex-end' },
            minHeight: 48,
          }}
        >
          {actionLabel}
        </Button>
      </Box>
    </Paper>
  )
}

function ResultsGrid({ loading, items, renderItem, skeletonCount = 6 }) {
  return (
    <Grid container spacing={2.4}>
      {loading
        ? Array.from({ length: skeletonCount }).map((_, idx) => (
            <Grid item xs={12} md={6} lg={4} key={'skeleton-' + idx}>
              <Paper sx={{ p: 2.5, height: '100%', display: 'grid', gap: 1.5 }}>
                <Skeleton variant='text' width='60%' />
                <Skeleton variant='text' />
                <Skeleton variant='rectangular' height={118} sx={{ borderRadius: 2 }} />
                <Skeleton variant='text' width='40%' />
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
        p: { xs: 2.6, md: 3 },
        borderRadius: 3,
        height: '100%',
        display: 'grid',
        gap: 1,
        alignContent: 'flex-start',
        background: alpha(palette.main, theme.palette.mode === 'light' ? 0.08 : 0.22),
        border: `1px solid ${alpha(palette.main, theme.palette.mode === 'light' ? 0.18 : 0.32)}`,
      }}
    >
      <Stack direction='row' spacing={1.2} alignItems='center'>
        {icon && (
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 12,
              display: 'grid',
              placeItems: 'center',
              backgroundColor: alpha(palette.main, theme.palette.mode === 'light' ? 0.22 : 0.35),
              color: theme.palette.mode === 'light' ? palette.dark : palette.light,
            }}
          >
            {icon}
          </Box>
        )}
        <Typography variant='body2' color='text.secondary'>
          {label}
        </Typography>
      </Stack>
      <Typography variant='h5' fontWeight={700}>
        {value}
      </Typography>
      {helper && (
        <Typography variant='body2' color='text.secondary'>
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
        p: { xs: 3, md: 4 },
        borderRadius: 3,
        border: (theme) => `1px dashed ${alpha(theme.palette.primary.main, 0.2)}`,
        background: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.05 : 0.12),
        display: 'grid',
        gap: 1,
        justifyItems: 'center',
      }}
    >
      {icon && <Box sx={{ color: 'primary.main', mb: 1.5 }}>{icon}</Box>}
      <Typography variant='h6' fontWeight={700}>
        {title}
      </Typography>
      {description && (
        <Typography color='text.secondary' sx={{ maxWidth: 520 }}>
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
        display: 'grid',
        placeItems: 'center',
        minHeight: '70vh',
        py: 6,
        background: alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.05 : 0.15),
        borderRadius: 3,
      }}
    >
      <Paper
        component='form'
        onSubmit={onSubmit}
        sx={{
          p: { xs: 3, md: 4 },
          width: '100%',
          maxWidth: 440,
          display: 'grid',
          gap: 2,
        }}
      >
        <Stack spacing={0.5}>
          <Typography variant='h5' fontWeight={700}>
            {title}
          </Typography>
          {subtitle && (
            <Typography color='text.secondary' variant='body2'>
              {subtitle}
            </Typography>
          )}
        </Stack>
        {error && <Alert severity='error'>{error}</Alert>}
        <Stack spacing={1.5}>{children}</Stack>
        {actions}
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























