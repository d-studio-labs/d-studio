#!/bin/sh
# The vocoder's modulator: a voice from macOS's `say`, as the sample bank "voice", one phrase
# per file, in this order (the order is the sample number: voice:0 … voice:3):
#   0 obey   1 no escape   2 dance   3 machine
# Needs macOS and ffmpeg (brew install ffmpeg). `npm run voice`, then restart `npm run dirt`
# to load them. Swap the voice (`say -v '?'` lists them) or the words below.
set -e
cd "$(dirname "$0")/.."
rm -rf samples/voice
mkdir -p samples/voice
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
voice=Samantha
i=0
for words in "obey" "no escape" "dance" "machine"; do
  say -v "$voice" -o "$tmp/$i.aiff" "$words"
  ffmpeg -y -loglevel error -i "$tmp/$i.aiff" -ac 1 -ar 48000 -af "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-2" "samples/voice/$i.wav"
  i=$((i + 1))
done
ls -la samples/voice
