# Your own samples

Put audio in `samples/<name>/` — one folder per sound, the folder name is the
sound's name. `.wav`, `.aiff` and `.flac` work.

```
samples/
  mykick/      kick1.wav  kick2.wav
  vox/         hello.wav
```

Restart `npm run dirt` (samples are loaded at boot), then:

```js
s('mykick') // first file
s('mykick:1') // second file (files are sorted by name)
s('vox').speed(0.5)
```

`npm run samples` downloads Roland TR-909 and TR-808 into the same layout
(`RolandTR909_bd`, …). For other drum machines pass bank names:
`npm run samples -- RolandTR707 LinnDrum`. `samples/` is gitignored — keep
your own recordings backed up elsewhere or remove it from `.gitignore`.
