import { fail, exact, text, id } from './security.mjs';
export const blockTypes = ['markdown','code','math','callout','flowchart','geometry','chart','example','quiz','blank','steps','matching','coding'];
const unsafe = /<\/?[a-z!]|javascript:|data:|vbscript:|file:|https?:\/\/[^\s)]*@/i;
export function validateBlock(block) {
  exact(block, ['id','type','text','language','label','data']);
  if (!id(block.id) || !blockTypes.includes(block.type)) fail(400, 'UNSUPPORTED_BLOCK');
  if (block.text !== undefined && (typeof block.text !== 'string' || block.text.length > 16000 || unsafe.test(block.text))) fail(400, 'UNSAFE_CONTENT');
  if (block.type==='markdown' && /!\[/.test(block.text??'')) fail(400,'EXTERNAL_IMAGE_DENIED');
  if (block.type==='math' && (block.text??'').length>2000) fail(400,'MATH_LIMIT');
  if (block.language !== undefined && block.language !== 'python') fail(400, 'UNSUPPORTED_LANGUAGE');
  if (block.label !== undefined) text(block.label, 200);
  if (['markdown','code','math','callout','example','coding'].includes(block.type) && typeof block.text !== 'string') fail(400, 'TEXT_REQUIRED');
  if (['flowchart','geometry','chart','quiz','blank','steps','matching'].includes(block.type)) {
    if (!block.label) fail(400, 'ACCESSIBLE_LABEL_REQUIRED');
    const d = block.data;
    if (!d || typeof d !== 'object' || JSON.stringify(d).length > 12000 || unsafe.test(JSON.stringify(d))) fail(400, 'INVALID_DIAGRAM');
    if (block.type === 'chart') {
      exact(d,['labels','values']);
      if (!Array.isArray(d.labels) || !Array.isArray(d.values) || d.values.length > 30 || d.labels.length !== d.values.length || !d.values.length || d.values.some(n => !Number.isFinite(n) || Math.abs(n) > 1000000) || d.labels.some(s=>typeof s!=='string'||s.length>80)) fail(400,'INVALID_CHART');
    }
    if (block.type === 'geometry') {
      exact(d,['points','closed']);
      if (typeof d.closed !== 'boolean' || !Array.isArray(d.points) || d.points.length < 2 || d.points.length > 30) fail(400,'INVALID_GEOMETRY');
      for(const p of d.points) { exact(p,['x','y','label']); if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>100||p.y<0||p.y>100||typeof p.label!=='string'||p.label.length>40) fail(400,'INVALID_POINT'); }
    }
    if (block.type === 'flowchart') {
      exact(d,['nodes','edges']);
      if (!Array.isArray(d.nodes)||!Array.isArray(d.edges)||d.nodes.length>20||!d.nodes.length||d.edges.length>30) fail(400,'INVALID_FLOWCHART');
      const ids=new Set(); for(const n of d.nodes){exact(n,['id','label']); if(!id(n.id)||ids.has(n.id))fail(400,'INVALID_NODE');ids.add(n.id);text(n.label,100);}
      for(const e of d.edges){exact(e,['from','to']);if(!ids.has(e.from)||!ids.has(e.to))fail(400,'INVALID_EDGE');}
    }
    if (block.type==='steps') {
      exact(d,['items']); if(!Array.isArray(d.items)||d.items.length>20||!d.items.length)fail(400,'INVALID_ITEMS');
      for(const item of d.items)text(item,300);
    }
    if(block.type==='matching') {
      exact(d,['items']);if(!Array.isArray(d.items)||!d.items.length||d.items.length>20)fail(400,'INVALID_MATCHES');
      const left=new Set(),right=new Set();for(const p of d.items){exact(p,['left','right']);text(p.left,300);text(p.right,300);if(left.has(p.left)||right.has(p.right))fail(400,'DUPLICATE_MATCH');left.add(p.left);right.add(p.right);}
    }
    if (['quiz','blank'].includes(block.type)) {
      exact(d,['prompt','options','answer','hint']);text(d.prompt,1000);text(d.answer,200);text(d.hint,1000);
      if(!Array.isArray(d.options)||d.options.length<2||d.options.length>8||d.options.some(s=>typeof s!=='string'||s.length>200)||!d.options.includes(d.answer))fail(400,'INVALID_QUIZ');
    }
  } else if (block.data !== undefined) fail(400,'UNEXPECTED_DATA');
  return block;
}
