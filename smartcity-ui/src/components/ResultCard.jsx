import React from 'react'
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Divider,
  Stack,
  Typography,
  useTheme,
} from '@mui/material'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import MapIcon from '@mui/icons-material/Map'
import { alpha } from '@mui/material/styles'
import { motion } from 'framer-motion'

export default function ResultCard({
  title,
  subtitle,
  link,
  lat,
  lon,
  primaryAction,
  secondaryAction,
  meta = [],
  source,
}) {
  const theme = useTheme()

  const backgroundAccent = React.useMemo(
    () =>
      theme.palette.mode === 'light'
        ? `linear-gradient(150deg, ${alpha(theme.palette.primary.light, 0.24)}, rgba(248,250,252,0.92))`
        : `linear-gradient(150deg, ${alpha('#0f172a', 0.82)}, rgba(15,23,42,0.72))`,
    [theme],
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: 'easeOut' }}>
      <Card
        sx={{
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 240,
          background: backgroundAccent,
          border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.16 : 0.3)}`,
          boxShadow: `0 32px 60px ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.16 : 0.3)}`,
          transition: 'transform .28s ease, box-shadow .28s ease',
          '&:hover': {
            transform: 'translateY(-8px)',
            boxShadow: `0 40px 75px ${alpha(theme.palette.secondary.main, 0.28)}`,
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(circle at top right, rgba(255,255,255,0.35), transparent 45%)',
            opacity: theme.palette.mode === 'light' ? 0.55 : 0.25,
            pointerEvents: 'none',
          },
          '&::before': {
            content: '""',
            position: 'absolute',
            inset: '-35% 55% auto -20%',
            background: `radial-gradient(circle, ${alpha(theme.palette.secondary.main, 0.32)}, transparent 65%)`,
          },
        }}
      >
        <CardContent sx={{ position: 'relative', zIndex: 1, display: 'grid', gap: 1.5 }}>
          <Stack direction='row' alignItems='center' justifyContent='space-between' spacing={1}>
            {source && (
              <Chip
                label={source}
                size='small'
                sx={{
                  borderRadius: 999,
                  fontWeight: 600,
                  letterSpacing: 0.4,
                  backgroundColor: alpha(theme.palette.primary.main, 0.22),
                  color: theme.palette.mode === 'light' ? theme.palette.primary.dark : theme.palette.primary.light,
                  px: 1.2,
                }}
              />
            )}
          </Stack>
          <Box>
            <Typography variant='h6' sx={{ fontWeight: 700, lineHeight: 1.3 }}>
              {title}
            </Typography>
            <Typography variant='body2' color='text.secondary' sx={{ mt: 1 }}>
              {subtitle}
            </Typography>
          </Box>
          {meta.length > 0 && (
            <Stack direction='row' spacing={1} flexWrap='wrap' useFlexGap sx={{ mt: 0.5 }}>
              {meta.slice(0, 4).map((chip) => (
                <Chip
                  key={chip}
                  label={chip}
                  size='small'
                  variant='outlined'
                  sx={{
                    borderRadius: 999,
                    borderColor: alpha(theme.palette.primary.main, 0.28),
                    backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === 'light' ? 0.9 : 0.18),
                    color: alpha(theme.palette.text.primary, 0.75),
                    fontWeight: 500,
                  }}
                />
              ))}
            </Stack>
          )}
        </CardContent>

        <Divider sx={{ mt: 'auto', opacity: 0.4 }} />

        <CardActions
          sx={{
            position: 'relative',
            zIndex: 1,
            px: 3,
            py: 2.2,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1,
            alignItems: 'center',
          }}
        >
          {link && (
            <Button
              size='small'
              variant='contained'
              endIcon={<OpenInNewIcon fontSize='small' />}
              href={link}
              target='_blank'
              rel='noreferrer'
              sx={{ textTransform: 'none', borderRadius: 999 }}
            >
              Visit
            </Button>
          )}
          {lat && lon && (
            <Button
              size='small'
              variant='outlined'
              startIcon={<MapIcon fontSize='small' />}
              href={`https://www.google.com/maps?q=${lat},${lon}`}
              target='_blank'
              rel='noreferrer'
              sx={{ textTransform: 'none', borderRadius: 999 }}
            >
              Map
            </Button>
          )}
          {primaryAction}
          {secondaryAction}
          {!link && !lat && !lon && !primaryAction && !secondaryAction && (
            <Box component='span' sx={{ color: 'text.disabled', fontSize: 12 }}>
              No quick actions available
            </Box>
          )}
        </CardActions>
      </Card>
    </motion.div>
  )
}
