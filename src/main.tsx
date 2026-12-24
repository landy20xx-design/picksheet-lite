import { createRoot } from 'react-dom/client';
import credits from '../THIRD_PARTY.txt';
import { useState,useRef,useMemo } from 'react';
import { Scan, FolderOpen, Download, Files, Check, LockKeyhole, Images, Aperture, RefreshCw, ChevronDown } from 'lucide-react';
import { archive, csv, indexFiles, match, supported, maxZip, type Mode, type Source } from './picks';
const sample = ['主机/DSC_0381.ARW','主机/DSC_0412.ARW','副机/IMG_0412.CR3','副机/IMG_0613.CR3','主机/DSC_0718.ARW','副机/IMG_0209.CR3'].map(path=>({path}));
const MAX = 2000;
function save(blob:Blob,name:string) {
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}

export default function Home(){
  const [files,setFiles]=useState<Source[]>([]),[input,setInput]=useState(''),[example,setExample]=useState(false);
  const [mode,setMode]=useState<Mode>('all'),[choices,setChoices]=useState(new Map<string,Source>());
  const [note,setNote]=useState(''),[busy,setBusy]=useState(false);
  const file=useRef<HTMLInputElement>(null),folder=useRef<HTMLInputElement>(null);
  const index=useMemo(()=>indexFiles(files,mode),[files,mode]);
  const tooMany=input.trim().split(/[\s,、;|。]+/u).length>MAX;
  const rows=useMemo(()=>match(files.length&&!tooMany?input:'',index,choices),[files,input,index,choices,tooMany]);
  const hits=rows.filter(r=>r.status==='已匹配'),missing=rows.filter(r=>r.status==='未找到').length,
    ambiguous=rows.filter(r=>r.status==='待确认').length,repeated=rows.length-hits.length-missing-ambiguous;
  const selected=hits.flatMap(x=>x.source?.file?[x.source.file]:[]);
  const bytes=selected.reduce((sum,f)=>sum+f.size,0);
  function reset(demo:boolean) {
    setFiles(demo?sample:[]);setInput(demo?'0381，0412，0613，0613，0700，0718':'');setExample(demo);
    setChoices(new Map());setNote('');setMode('all');
  }
  function load(el:HTMLInputElement) {
    if(!el.files?.length)return;
    const data=Array.from(el.files,f=>({file:f,path:f.webkitRelativePath||f.name})).filter(f=>supported(f.path));
    el.value='';
    if(example)setInput('');
    setExample(false);setChoices(new Map());setMode('all');setFiles(data);
    setNote(data.length?'':'没有找到支持的照片，请选择 RAW、JPG、PNG、HEIC 或 TIFF 文件。');
  }
  async function download(){
    setBusy(true);setNote('');
    try{save(await archive(selected),'拾片-'+selected.length+'张.zip')}
    catch {setNote('无法打包，请确认原片可读、文件不为空，或分批选择后重试。')}
    finally{setBusy(false)}
  }
  const ready=hits.length>0 && !example && !ambiguous && bytes<=maxZip;
  const summary=hits.length+' 张匹配，'+ambiguous+' 个待确认，'+missing+' 个未找到，'+repeated+' 个重复';
  return <>
    <header><div className="nav"><div className="brand"><span><Scan size={28}/><Check size={15}/></span>拾片 <b>PICKSHEET</b></div>
      <span className="safe">免费离线版</span></div></header>
    <main>
      <section className="hero">
        <div><div className="eyebrow"><i/> 摄影师工具箱 <span>/</span> 报号找片</div>
          <h1>按客户报号，批量找原片</h1>
          <p>粘贴选片编号，核对重号和漏号，按客户的顺序打包下载。</p>
        </div>
        <button className="dark" disabled={busy} onClick={()=>reset(!example)}>{example?<RefreshCw size={17}/>:<Aperture size={18}/>}{example?'退出示例':'用示例试一遍'}</button>
      </section>
      <section className="desk">
        <fieldset disabled={busy}>
          <div className="panel">
            <div className="title"><label htmlFor="codes">客户选片编号</label><button className="link" onClick={()=>reset(false)}>清空全部</button></div>
            <textarea id="codes" value={input} maxLength={40000} spellCheck={false} placeholder={'0381，0412，0613\n或 DSC_0381.JPG'} onChange={e=>{setInput(e.target.value);setNote('')}}/>
            <p className="fine">用空格、逗号或换行分隔。数字匹配文件名末尾的完整编号。</p>
          </div>
          <div className="panel">
            <div className="title">原片来源 <span className="safe"><LockKeyhole size={14}/>照片和文件名不上传</span></div>
            <input hidden ref={folder} type="file" multiple {...{webkitdirectory:''}} onChange={e=>load(e.currentTarget)}/>
            <input hidden ref={file} type="file" multiple onChange={e=>load(e.currentTarget)}/>
            <div className="drop">
              {files.length?<><Images size={24}/><strong>{example?'示例文件名 · ':''}{files.length} 个照片文件</strong></>:<><FolderOpen size={32} strokeWidth={1.5}/><strong>从电脑或手机选择照片</strong></>}
              <div className="actions"><button className="outline folder" onClick={()=>folder.current?.click()}>选文件夹</button>
              <button className="outline" onClick={()=>file.current?.click()}>选文件</button></div>
            </div>
            <p className="fine">支持 RAW、JPG、HEIC 等格式。只读原片，建议在电脑上操作。</p>
          </div>
        </fieldset>
        {(note||tooMany)&&<p className="warning" role="alert">{tooMany?'一次最多核对 2,000 个编号，请分批粘贴。':note}</p>}
        <div className="results">
          <div className="title"><span><Files size={18}/>核对清单</span>
            <div className="select"><select disabled={busy} value={mode} aria-label="选择匹配格式" onChange={e=>{setMode(e.target.value as Mode);setChoices(new Map())}}>
              <option value="all">全部格式</option><option value="raw">仅 RAW</option><option value="jpg">仅 JPG</option></select><ChevronDown size={15}/></div>
          </div>
          <p className="fine" aria-live="polite">{rows.length?summary:!input.trim()?'填入客户发来的编号后，这里会列出对应原片。':files.length?'请检查编号格式。':'请选择照片文件或文件夹。'}</p>
          {!!rows.length&&<>
            <div className="table"><table><thead><tr><th>报号</th><th>原片路径</th><th>结果</th></tr></thead>
              <tbody>{rows.map((r,i)=><tr key={i}>
                <td>{r.token}</td>
                <td>{r.candidates.length>1&&r.status!=='重复'?<div className="select"><select disabled={busy} aria-label={'选择 '+r.token+' 的原片'} value={r.source?r.candidates.indexOf(r.source):-1} onChange={e=>{
                  const c=new Map(choices),s=r.candidates[+e.target.value];if(s)c.set(r.key,s);else c.delete(r.key);setChoices(c)
                }}><option value={-1}>{r.candidates.length} 个同号文件，请选择</option>{r.candidates.map((f,n)=><option key={n} value={n}>{f.path}</option>)}</select><ChevronDown size={15}/></div>:r.source?.path||'—'}</td>
                <td><span data-status={r.status}>{r.status}</span></td>
              </tr>)}</tbody></table></div>
            <div className="export">
              <button className="outline" onClick={()=>save(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}),'拾片核对清单.csv')}>导出清单 CSV</button>
              <button className="dark" disabled={!ready||busy} onClick={download}><Download size={16}/>{busy?'正在打包…':'打包已匹配的 '+hits.length+' 张'}</button>
            </div>
            <p className="fine">{example?'示例只有文件名，可下载核对清单。打包原片请先选取自己的文件。':ambiguous?'请先确认同号文件。':bytes>maxZip?'本批超过 256 MB，请减少编号后分批打包。':'每批最多 256 MB。未找到和重复的编号会跳过，原片保持不变。'}</p>
          </>}
        </div>
      </section>
      <footer>离线版 · 文件仅在本机处理，无需联网。<a href="#credits">第三方许可</a></footer>
      <details id="credits"><summary>依赖及许可</summary><pre style={{whiteSpace:'pre-wrap'}}>{credits}</pre></details>
    </main>
  </>;
}

createRoot(document.getElementById('app')!).render(<Home/>);
