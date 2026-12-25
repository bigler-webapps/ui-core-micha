// Evidence for the resting label of a field: the fields of the theme side by side, empty and filled, so a browser
// measurement can compare the label with the input box. Imports only the library, so it also runs against an older theme.
import {
  Autocomplete, Box, FormControl, InputLabel, MenuItem, OutlinedInput, Select, Stack, TextField, Typography,
} from '@mui/material';

const OPTIONS = ['Alpha', 'Beta', 'Gamma'];

function Cell({ id, title, children }) {
  return (
    <Box data-testid={id} sx={{ width: 240 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>{title}</Typography>
      {children}
    </Box>
  );
}

const select = (props) => (
  <TextField select fullWidth label="Role" {...props}>
    {OPTIONS.map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
  </TextField>
);

const suggest = (value) => (
  <Autocomplete
    options={OPTIONS}
    value={value}
    renderInput={(params) => <TextField {...params} label="Name" />}
  />
);

export default function ThemeFieldsEntry() {
  return (
    <Stack direction="row" flexWrap="wrap" gap={3} sx={{ py: 3 }}>
      <Cell id="tf-text-empty" title="text, empty"><TextField fullWidth label="First name" /></Cell>
      <Cell id="tf-text-filled" title="text, filled"><TextField fullWidth label="First name" defaultValue="Ada" /></Cell>
      <Cell id="tf-select-empty" title="selection, empty">{select({ defaultValue: '' })}</Cell>
      <Cell id="tf-select-filled" title="selection, filled">{select({ defaultValue: 'Beta' })}</Cell>
      <Cell id="tf-suggest-empty" title="suggestions, empty">{suggest(null)}</Cell>
      <Cell id="tf-suggest-filled" title="suggestions, filled">{suggest('Gamma')}</Cell>
      <Cell id="tf-multiline-empty" title="several lines, empty"><TextField fullWidth multiline minRows={3} label="Message" /></Cell>
      <Cell id="tf-multiline-filled" title="several lines, filled"><TextField fullWidth multiline minRows={3} label="Message" defaultValue="Hello" /></Cell>
      <Cell id="tf-formcontrol-empty" title="FormControl + Select, empty">
        <FormControl fullWidth>
          <InputLabel id="tf-formcontrol-label">Role</InputLabel>
          <Select labelId="tf-formcontrol-label" label="Role" value="">
            {OPTIONS.map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
          </Select>
        </FormControl>
      </Cell>
      <Cell id="tf-formcontrol-multiline-empty" title="FormControl + several lines, empty">
        <FormControl fullWidth>
          <InputLabel htmlFor="tf-formcontrol-multiline">Message</InputLabel>
          <OutlinedInput id="tf-formcontrol-multiline" label="Message" multiline minRows={3} />
        </FormControl>
      </Cell>
      <Cell id="tf-small-empty" title="small text, empty"><TextField fullWidth size="small" label="First name" /></Cell>
      <Cell id="tf-small-filled" title="small text, filled"><TextField fullWidth size="small" label="First name" defaultValue="Ada" /></Cell>
      <Cell id="tf-small-select-empty" title="small selection, empty">{select({ size: 'small', defaultValue: '' })}</Cell>
      <Cell id="tf-small-select-filled" title="small selection, filled">{select({ size: 'small', defaultValue: 'Beta' })}</Cell>
      <Cell id="tf-filled-empty" title="filled variant, empty"><TextField fullWidth variant="filled" label="First name" /></Cell>
      <Cell id="tf-standard-empty" title="standard variant, empty"><TextField fullWidth variant="standard" label="First name" /></Cell>
      <Cell id="tf-override" title="label position set by the app">
        <TextField
          fullWidth
          label="First name"
          slotProps={{ inputLabel: { sx: { transform: 'translate(14px, 4px) scale(1)' } } }}
        />
      </Cell>
    </Stack>
  );
}
