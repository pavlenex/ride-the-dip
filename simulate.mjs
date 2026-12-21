import {build} from 'esbuild'
await build({entryPoints:['sim-entry.js'],bundle:true,platform:'node',outfile:'sim.cjs'})
await import('./sim.cjs')
