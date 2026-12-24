import {build} from 'esbuild';
import {readFileSync, writeFileSync} from 'node:fs';
const bundled=await build({entryPoints:['src/main.tsx'],format:'iife',jsx:'automatic',target:'es2021',bundle:true,write:false, minify:true,loader:{'.txt':'text'},define:{'process.env.NODE_ENV':'"production"'}});
const css=readFileSync('src/globals.css','utf8');
const js=bundled.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
writeFileSync('PickSheet.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>拾片 · 免费离线版</title><style>${css}details{margin-bottom:3rem}</style><div id="app"></div><script>${js}</script></html>`);
