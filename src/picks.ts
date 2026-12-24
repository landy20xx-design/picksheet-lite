import { Zip, ZipPassThrough } from 'fflate';

const raw = /\.(?:cr[23w]|nef|nrw|arw|dng|raf|orf|rw2|pef|srw|srf|sr2|3fr|iiq|rwl|raw|x3f)$/i;
const jpg = /\.jpe?g$/i;
const other = /\.(?:heic|heif|png|tiff?|webp|avif)$/i;
export type Mode = 'all' | 'raw' | 'jpg';
export type Source = {path:string, file?: File};
export const maxZip = 256 * 1024 * 1024;

function stem(name:string) {
  return name.normalize('NFKC').trim().replace(raw,'').replace(jpg,'').replace(other,'').toUpperCase();
}
function digits(s:string) {
  return s.replace(/^0+(?=\d)/,'');
}
export function supported(path:string) {
  return !path.split('/').some(s=>s.startsWith('.') || s === '__MACOSX') && (raw.test(path)||jpg.test(path)||other.test(path));
}
export function indexFiles(sources:Source[],mode:Mode) {
  const index=new Map<string,Source[]>();
  function add(key:string,s:Source) {
    const list=index.get(key);
    if (list) list.push(s);
    else index.set(key,[s]);
  }
  for (const s of sources) {
    if (!supported(s.path) || (mode==='raw'&&!raw.test(s.path)) || (mode==='jpg'&&!jpg.test(s.path))) continue;
    const name=stem(s.path.split('/').pop()!);
    add('='+name,s);
    const n=name.match(/\d+$/)?.[0];
    if (n) add('#'+digits(n),s);
  }
  return index;
}

export function match(input:string,index:ReturnType<typeof indexFiles>,choices:Map<string,Source>) {
  const tokens=input.normalize('NFKC').split(/[\s,、;|。]+/u).filter(Boolean);
  const seen=new Set<string>(),used=new Set<Source>();
  return tokens.map(token=>{
    const s=stem(token), key=/^\d+$/.test(s)?'#'+digits(s):'='+s;
    const candidates=index.get(key) ?? [];
    const choice=choices.get(key);
    const source=candidates.length===1 ? candidates[0] : choice && candidates.includes(choice) ? choice : undefined;
    const duplicate=seen.has(key) || !!source && used.has(source);
    seen.add(key);
    if (source) used.add(source);
    const status=duplicate?'重复':source?'已匹配':candidates.length?'待确认':'未找到';
    return {token,key,candidates,source,status};
  });
}

export function csv(rows:ReturnType<typeof match>) {
  const quote=(s:string)=>'"'+(/^[=+@\-\s]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
  return '\ufeff'+[['客户报号','结果','相对路径'],...rows.map(r=>[r.token,r.status,r.source?.path??''])].map(fields=>fields.map(quote).join(',')).join('\r\n');
}

export async function archive(files:File[]) {
  if (!files.length || files.some(f=>!f.size) || files.reduce((total,f)=>total+f.size,0)>maxZip) throw Error('原片容量不符合要求，请分批操作。');
  const chunks: Blob[]=[];
  const zip=new Zip((err,data)=>{
    if(err) throw err;
    chunks.push(new Blob([new Uint8Array(data)]));
  });
  for (const [i,file] of files.entries()) {
    const item=new ZipPassThrough(String(i+1).padStart(3,'0')+'_'+file.name.replace(/[\x00-\x1f/\\:*?"<>|]/g,'_'));
    zip.add(item);
    for(let offset=0;offset<file.size;offset+=1024*1024) {
      const end=Math.min(offset+1024*1024,file.size);
      item.push(new Uint8Array(await file.slice(offset,end).arrayBuffer()),end===file.size);
    }
  }
  zip.end();
  return new Blob(chunks,{type:'application/zip'});
}
