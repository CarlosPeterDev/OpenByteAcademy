// Rewrite only the trusted runtime's memory descriptor. No arbitrary module input.
export function capMemory(bytes, maxPages=4096) {
 const input=new Uint8Array(bytes);let offset=8,found=false;
 if(Buffer.from(input.subarray(0,8)).toString('hex')!=='0061736d01000000')throw Error('Invalid WASM header');
 const read=()=>{let n=0,shift=0,b;do{if(shift>=35||offset>=input.length)throw Error('Invalid LEB');b=input[offset++];n+=(b&127)*2**shift;shift+=7;}while(b&128);return n;};
 const leb=n=>{const a=[];do{const b=n&127;n=Math.floor(n/128);a.push(b|(n?128:0));}while(n);return a;};
 const output=[...input.subarray(0,8)];const chunks=[new Uint8Array(output)];
 while(offset<input.length){const begin=offset,id=input[offset++],length=read(),start=offset,end=start+length;if(end>input.length)throw Error('Invalid section');
  if(id!==5){chunks.push(input.subarray(begin,end));offset=end;continue;}
  if(found)throw Error('Duplicate memory section');found=true;
  const count=read(),flags=read(),min=read(),priorMax=flags===1?read():null;
  if(count!==1||flags>1||min>maxPages||offset!==end||priorMax!==null&&priorMax<min)throw Error('Unsupported memory layout');
  const data=new Uint8Array([...leb(1),...leb(1),...leb(min),...leb(Math.min(priorMax??maxPages,maxPages))]);
  chunks.push(new Uint8Array([5,...leb(data.length)]),data);offset=end;
 }
 if(!found)throw Error('No bounded memory');
 return Buffer.concat(chunks.map(c=>Buffer.from(c)));
}
