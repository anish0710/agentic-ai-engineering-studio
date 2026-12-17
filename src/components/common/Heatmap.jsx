import { useMemo, useState } from 'react';
import { Box, Tooltip, Typography, useTheme } from '@mui/material';
import { heatmapWeeks, formatDate } from '../../utils/date';

const level = (n) => (n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : 4);

export default function Heatmap({ activity, weeks = 12 }) {
  const theme = useTheme();
  const [showTable, setShowTable] = useState(false);
  const cols = useMemo(() => heatmapWeeks(activity, weeks), [activity, weeks]);
  const total = cols.flat().reduce((a, d) => a + d.count, 0);
  const heat = theme.palette.studio.heat;

  return (
    <Box>
      <Box role="group" aria-label={`${weeks}-week daily study heatmap showing ${total} total actions`} sx={{ display: 'grid', gridTemplateColumns: `repeat(${weeks}, 1fr)`, gap: { xs: '3px', sm: '5px' } }}>
        {cols.map((week, w) => (
          <Box key={w} sx={{ display: 'grid', gridTemplateRows: 'repeat(7, 1fr)', gap: { xs: '3px', sm: '5px' } }}>
            {week.map((d) => (
              <Tooltip key={d.key} title={`${formatDate(d.date, { month: 'short', day: 'numeric' })}: ${d.count} study action${d.count === 1 ? '' : 's'}`}>
                <Box component="button" aria-label={`${formatDate(d.date, { month: 'short', day: 'numeric' })}: ${d.count} study actions`} sx={{ aspectRatio: '1', border: 0, p: 0, borderRadius: '3px', bgcolor: heat[level(d.count)], cursor: 'default', maxHeight: 22 }} />
              </Tooltip>
            ))}
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1, gap: 1 }}>
        <Typography variant="caption">{weeks} weeks ago</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="caption">Less</Typography>
          {heat.map((c) => (
            <Box key={c} sx={{ width: 11, height: 11, borderRadius: '2px', bgcolor: c }} />
          ))}
          <Typography variant="caption">More</Typography>
        </Box>
        <Typography variant="caption">Today</Typography>
      </Box>
      <Box component="details" open={showTable} onToggle={(e) => setShowTable(e.currentTarget.open)} sx={{ mt: 1 }}>
        <Box component="summary" sx={{ cursor: 'pointer', fontSize: '0.8rem', color: 'text.secondary' }}>
          Weekly activity table
        </Box>
        <Box component="table" sx={{ mt: 1, fontSize: '0.8rem', borderCollapse: 'collapse', '& td, & th': { pr: 2, py: 0.25, textAlign: 'left' } }}>
          <thead>
            <tr>
              <th>Week starting</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {cols.map((week) => (
              <tr key={week[0].key}>
                <td>{formatDate(week[0].date, { month: 'short', day: 'numeric' })}</td>
                <td>{week.reduce((a, d) => a + d.count, 0)}</td>
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
    </Box>
  );
}
