import { style } from '@vanilla-extract/css'

const canvas = style({
  gridArea: 'lanes',
  width: '100%',
  height: '100%',
  minHeight: 0,
  display: 'block',
  selectors: { '&[hidden]': { display: 'none' } },
})

export default { canvas }
