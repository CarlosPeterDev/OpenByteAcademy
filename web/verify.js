const status=document.querySelector('#status');
const identifier=new URLSearchParams(location.search).get('id');
if(!/^[A-Za-z0-9_-]{32}$/.test(identifier??'')){status.textContent='Invalid certificate identifier.';}else{
fetch(`/api/verify?id=${encodeURIComponent(identifier)}`,{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const d=await r.json();status.textContent=`Status: ${d.status}`;for(const [label,value]of [['Course',d.courseTitle],['Issued',d.issuedAt],['Name',d.name]]){if(!value)continue;const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;document.querySelector('#details').append(dt,dd);}}).catch(()=>{status.textContent='Verification unavailable. This is not proof of a valid certificate.';});}
