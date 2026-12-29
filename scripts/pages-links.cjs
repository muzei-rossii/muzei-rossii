const fs = require('node:fs');
module.exports = function createLinks(out) {
  function page(route) {
    fs.mkdirSync(out+'/'+route,{recursive:true});
    fs.copyFileSync(out+'/index.html',out+'/'+route+'/index.html');
  }
  function slug(id) {
    if(!/^[a-z0-9_-]+$/i.test(String(id)))throw Error('Invalid public link');
    return String(id);
  }
  page('demo');
  const catalog=JSON.parse(fs.readFileSync(out+'/content/catalog.json','utf8'));
  for(const museum of catalog.museums) {
    const mid=slug(museum.id);
    page('m/'+mid);
    if(museum.connected)for(const e of museum.exhibits||[])page('e/'+mid+'/'+slug(e.id));
  }
};
