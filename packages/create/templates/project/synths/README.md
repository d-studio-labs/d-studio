Your own SuperDirt `.scd` SynthDefs go here. They're loaded after
`@d-studio-labs/core`'s own, so you can reference anything it defines.

The base synths (`dbass`, `dkick`, `dkeys`, `dstrings`, `dpluck`, `dsaw`,
`dpad`, `dchord` and more) come with `@d-studio-labs/synths`, so nothing
needs to be here for `tracks/velvet/` or `tracks/hello/`. A SynthDef of the
same name in this folder replaces the base one for this project.
