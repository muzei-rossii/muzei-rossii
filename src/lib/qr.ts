const APPROVED_SITES=['https://ros-muzei.ru','https://muzei-rossii.netlify.app','https://test-museum-rossii.netlify.app','https://muzei-rossii.gitverse.site/test-museum','https://muzei-rossii.gitverse.site/muzei-rossii-web'];
const LEGACY='https://muzei-rossii.github.io/muzei-rossii';
export const validId=(s:unknown):s is string=>typeof s==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(s)&&!['constructor','prototype','__proto__'].includes(s.toLowerCase());
export function parseManualId(value:string):string|null {
 const code=value.trim().replace(/^№\s*/, '');
 return validId(code)?code:null;
}
export function parseCode(data: string, siteUrl = LEGACY): { museumId?: string; exhibitId?: string } | null {
  if(typeof data!=='string'||data.length>512)return null;
  const value=data.trim();
  if(!value||/[\u0000-\u001f\u007f%?#\\]/.test(value))return null;
  const bases=[siteUrl.replace(/\/$/,''),LEGACY,...APPROVED_SITES].filter(x=>/^https:\/\//.test(x));
  const prefix=bases.find(b=>value.startsWith(b+'/'));
  const route=prefix?value.slice(prefix.length):value.replace(/^muzei(?:-lab)?:\/\//i,'');
  const exhibit=route.match(/^\/?e\/([^/]+)\/([^/]+)\/?$/i);
  if(exhibit&&validId(exhibit[1])&&validId(exhibit[2]))return {museumId:exhibit[1],exhibitId:exhibit[2]};
  const museum=route.match(/^\/?m\/([^/]+)\/?$/i);
  if(museum&&validId(museum[1]))return {museumId:museum[1]};
  const number=value.match(/^(?:muzei(?:-lab)?:\/\/exhibit\/)?(\d{1,5})$/);
  return number?{exhibitId:number[1]}:null;
}
