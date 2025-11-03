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
      `linear-gradient(135deg, ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.14 : 0.28)}, ${alpha(
        theme.palette.secondary.main,
        theme.palette.mode === 'light' ? 0.12 : 0.25,
      )})`,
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
          border: `1px solid ${alpha(theme.palette.primary.main, theme.palette.mode === 'light' ? 0.12 : 0.22)}`,
          transition: 'transform .28s ease, box-shadow .28s ease',
          '&:hover': {
            transform: 'translateY(-6px)',
            boxShadow: `0 30px 60px ${alpha(theme.palette.primary.main, 0.22)}`,
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(circle at top right, rgba(255,255,255,0.45), transparent 45%)',
            opacity: theme.palette.mode === 'light' ? 0.55 : 0.25,
            pointerEvents: 'none',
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
                  letterSpacing: 0.3,
                  backgroundColor: alpha(theme.palette.primary.main, 0.16),
                  color: theme.palette.primary.dark,
                }}
              />
            )}
          </Stack>
          <Box>
            <Typography variant='h6' sx={{ fontWeight: 700, lineHeight: 1.35 }}>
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
                    borderRadius: 10,
                    borderColor: alpha(theme.palette.primary.main, 0.35),
                    backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === 'light' ? 0.75 : 0.25),
                    color: theme.palette.text.secondary,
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
            py: 2,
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
