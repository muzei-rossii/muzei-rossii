'use strict';
// Read-only resource and host capability check; no mounts, services or writes.
const fs=require('node:fs'),os=require('node:os');
const MiB=1024*1024;
function report({memAvailable,totalMem,diskAvailable,systemd,nodeMajor,root,dependsTrusted}){
 const checks={node:nodeMajor>=24,systemd:systemd===true,root:root===true,dependencies:dependsTrusted===true,onePilotMemory:memAvailable>=256*MiB,onePilotDisk:diskAvailable>=1536*MiB,twoPilotMemory:memAvailable>=512*MiB,twoPilotDisk:diskAvailable>=3072*MiB};
 return {checks,resources:{availableMemoryMiB:Math.floor(memAvailable/MiB),totalMemoryMiB:Math.floor(totalMem/MiB),availableDiskMiB:Math.floor(diskAvailable/MiB)},onePilotEligible:['node','systemd','root','dependencies','onePilotMemory','onePilotDisk'].every(k=>checks[k]),twoPilotsResourceEligible:checks.twoPilotMemory&&checks.twoPilotDisk,notice:'Resource eligibility is not production readiness. No changes were made.'};
}
function trustedDependencies(dir){try{for(let p=dir;;p=require('node:path').dirname(p)){const st=fs.lstatSync(p);if(!st.isDirectory()||st.uid!==0||(st.mode&0o022))return false;if(p===require('node:path').dirname(p))break;}return fs.existsSync(dir+'/qrcode/package.json')}catch{return false}}
function inspect(){const avail=Number(/^MemAvailable:\s+(\d+) kB$/m.exec(fs.readFileSync('/proc/meminfo','utf8'))?.[1]||0)*1024, disk=(()=>{try{return fs.statfsSync('/var/lib')}catch{return {bavail:0,bsize:0}}})();let systemd=false;try{systemd=fs.readFileSync('/proc/1/comm','utf8').trim()==='systemd'&&fs.statSync('/run/systemd/system').isDirectory()}catch{}return report({memAvailable:avail,totalMem:os.totalmem(),diskAvailable:disk.bavail*disk.bsize,systemd,nodeMajor:Number(process.versions.node.split('.')[0]),root:process.getuid()===0,dependsTrusted:trustedDependencies('/opt/ros-muzei/deps/node_modules')});}
if(require.main===module){const r=inspect();console.log(JSON.stringify(r,null,2));if(!r.onePilotEligible)process.exitCode=2;}
module.exports={report};
