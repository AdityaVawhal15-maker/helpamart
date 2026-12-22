// Source locations and PostgreSQL structure, never rows or credentials.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import ts from 'typescript'
const schema=JSON.parse(readFileSync(process.argv[2],'utf8'))
const out=['# Helpamart database contract','',
  'This reference describes the candidate after all three migrations. The deployed baseline has 12 tables. The operations migration adds five tables and four columns to existing tables. See the release checklist for activation requirements.','']
const code=s=>'\x60'+String(s).replaceAll('|','&#124;').replaceAll('\n',' ')+'\x60'
function table(names,rows){
  if(!rows.length)return
  out.push('| '+names.join(' | ')+' |','| '+names.map(()=>'---').join(' | ')+' |',
    ...rows.map(r=>'| '+r.map(c=>c===null?'—':code(c)).join(' | ')+' |'),'')
}
out.push('## Relationships','','```mermaid','erDiagram')
for(const c of schema.constraints){
 const match=c.definition.match(/^FOREIGN KEY \((\w+)\) REFERENCES ([\w.]+)/)
 if(match){
   const nullable=schema.columns.find(col=>col.table_name===c.relname && col.column_name===match[1])?.is_nullable==='YES'
   const unique=['hm_mentors.user_id','hm_profiles.id'].includes(c.relname+'.'+match[1])
   out.push('  '+match[2].replace('.','_')+' '+(nullable?'|o':'||')+'--'+(unique?'o|':'o{')+' '+c.relname+' : '+match[1])
 }
}
out.push('```','','Event subject IDs and reviewer IDs are audit references. They are deliberately retained independently from the underlying account.','',
 '## Access paths','','Every static Supabase call is listed by file and source line. A wildcard selects the table row shown below. The split query builder in AuthContext inserts or updates the draft fields listed in mentorDraft.ts. The dashboard uses an allowlist in api/_dashboard.ts. Payment reconciliation chooses between bookings and Udaan. Storage operations target separate buckets.','')
const uses=[]
for(const dir of ['src','api','supabase/functions']){
  for(const f of readdirSync(dir,{recursive:true}).filter(f=>/\.tsx?$/.test(f)).sort()){
    const file=dir+'/'+f
    const tree=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true)
    function visit(n){
      if(ts.isCallExpression(n)&&ts.isPropertyAccessExpression(n.expression)){
        const method=n.expression.name.text
        const object=n.expression.expression.getText(tree)
        if(['from','rpc'].includes(method) && !['Array','Buffer','Object','Uint8Array'].includes(object)){
          let chain=n
          while(ts.isPropertyAccessExpression(chain.parent)||ts.isCallExpression(chain.parent))chain=chain.parent
          const arg=n.arguments[0]?.getText(tree).replaceAll("'","")
          const calls=Array.from(chain.getText(tree).matchAll(/\.(insert|upsert|update|select|delete|upload|list|createSignedUrls)\(/g),m=>m[1])
          const label=calls.length?calls.join(' → '):method==='rpc'?'RPC':'builder'
          const projection=chain.getText(tree).match(/\.select\(\s*['"`]([^'"`]+)['"`]/)?.[1].replace(/\s+/g,' ')
          uses.push([file+'#L'+(tree.getLineAndCharacterOfPosition(n.getStart()).line+1),arg,label,projection||null])
        }
      }
      ts.forEachChild(n,visit)
    }
    visit(tree)
  }
}
table(['Source','Target','Operation','Static projection'],uses)
out.push('## Tables and privileges','','Grants describe maximum column access. RLS policies further restrict rows. The service role can bypass RLS and belongs only on trusted servers. The column list includes generated and default values.','')
for(const name of new Set(schema.columns.map(c=>c.table_name))){
  const cols=schema.columns.filter(c=>c.table_name===name)
  out.push('### '+name,'')
  table(['Column','PostgreSQL type','Nullable','Default'],cols.map(c=>[c.column_name,c.udt_name,c.is_nullable,c.column_default]))
  table(['Role','Operation','Columns'],schema.grants.filter(c=>c.table_name===name).map(g=>[g.grantee,g.privilege_type,g.cols.split(', ').length===cols.length?'all':g.cols]))
  for(const row of schema.constraints.filter(c=>c.relname===name))out.push('- '+code(row.definition))
  for(const row of schema.indexes.filter(c=>c.tablename===name))out.push('- '+code(row.indexdef))
  out.push('')
}
out.push('## Policy matrix','')
table(['Table','Policy','Roles','Mode','Command','Using','With check'],schema.policies.map(p=>[p.tablename,p.policyname,p.roles,p.permissive,p.cmd,p.qual,p.with_check]))
out.push('## Routines','','The private schema is outside PostgREST. Trigger execution is controlled through the invoking write.','')
table(['Function','Parameters','Definer','Anon','Signed in','Server'],schema.routines.map(p=>[p.namespace+'.'+p.name,p.arguments,p.definer,p.anon,p.authenticated,p.service_role]))
out.push('## Triggers','')
table(['Table','Name','Timing','Events','Handler'],schema.triggers.map(t=>Object.values(t)))
writeFileSync('docs/database-contract.md',out.join('\n').trimEnd()+'\n')
console.log('Indexed',uses.length,'Supabase calls')
